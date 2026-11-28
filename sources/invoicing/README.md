# Sources for the format `.invoice`

The Algerian texts the format `.invoice` will rest on, read at the source: the
Journal officiel (JORADP) and the 2026 tax codes published by the Direction générale
des impôts (DGI). The PDF files are downloaded copies and are not kept in git (see
`.gitignore`); this index says where each one comes from and what was read in it.
Gathered on 2026-11-28. A page number is the page printed in the Journal officiel,
which is also the PDF page for these issues; for the DGI codes, "PDF page" is the
page of the PDF file.

Nothing here is a format or a rule of the standard: it is what the law says, with
what could not be read or confirmed said as such.

## Texts

| File | Text | Source | Pages read |
|---|---|---|---|
| `JO-2004-041-loi-04-02-pratiques-commerciales.pdf` (and `-ar`) | Loi n° 04-02 du 23 juin 2004 fixant les règles applicables aux pratiques commerciales | JO n° 41 of 27 Jun 2004 | 3 to 6 |
| `JO-2010-046-loi-10-06-pratiques-commerciales.pdf` (and `-ar`) | Loi n° 10-06 du 15 août 2010 modifiant et complétant la loi n° 04-02 | JO n° 46 of 18 Aug 2010 | 10 to 11 |
| `JO-2017-076-loi-17-11-loi-de-finances-2018.pdf` (and `-ar`) | Loi de finances 2018, art. 85, 86, 120, 121 (amend loi 04-02) | JO n° 76 of 28 Dec 2017 | 40, 54 to 55 |
| `JO-2018-042-loi-18-13-LFC-2018.pdf` (and `-ar`) | Loi de finances complémentaire 2018, art. 4 (rewrites art. 10 and 12 of loi 04-02) | JO n° 42 of 15 Jul 2018 | 7 to 8 |
| `JO-2005-080-decret-05-468-facture.pdf` (and `-ar`) | Décret exécutif n° 05-468 du 10 décembre 2005 fixant les conditions et les modalités d'établissement de la facture, du bon de transfert, du bon de livraison et de la facture récapitulative | JO n° 80 of 11 Dec 2005 | 16 to 18 |
| `JO-2016-010-decret-16-66-document-tenant-lieu-de-facture.pdf` (and `-ar`) | Décret exécutif n° 16-66 du 16 février 2016 définissant le modèle du document tenant lieu de facture | JO n° 10 of 22 Feb 2016 | 3 to 4 |
| `JO-2014-030-arrete-01-08-2013-fausses-factures.pdf` (and `-ar`) | Arrêté du 1er août 2013 définissant l'acte d'établissement de fausses factures ou de factures de complaisance | JO n° 30 of 21 May 2014 | 7 to 8 |
| `JO-2018-028-loi-18-05-commerce-electronique.pdf` (and `-ar`) | Loi n° 18-05 du 10 mai 2018 relative au commerce électronique, art. 20 | JO n° 28 of 16 May 2018 | 7 |
| `JO-2015-033-decret-15-153-seuil-paiements-scripturaux.pdf` (and `-ar`) | Décret exécutif n° 15-153 du 16 juin 2015 fixant le seuil applicable aux paiements devant être effectués par les moyens de paiement scripturaux | JO n° 33 of 22 Jun 2015 | 5 to 6 |
| `JO-2024-084-loi-de-finances-2025.pdf` (and `-ar`) | Loi de finances 2025 | JO n° 84 of 26 Dec 2024 | searched (see electronic invoicing) |
| `JO-2025-088-loi-de-finances-2026.pdf` (and `-ar`) | Loi de finances 2026 (loi n° 25-17), art. 58, 72 to 74, 81, 109 | JO n° 88 of 31 Dec 2025 | 49 to 53, 61 |
| `CTCA-2026-DGI.pdf` (and `-ar`) | Code des taxes sur le chiffre d'affaires, 2026 edition | DGI, file 3725 (ar 3719) | PDF pages 17, 28 to 29, 38, 40 to 41 |
| `CPF-2026-DGI.pdf` (and `-ar`) | Code des procédures fiscales, 2026 edition | DGI, file 3723 (ar 3717) | PDF pages 18, 40, 44 |
| `Code-du-timbre-2026-DGI.pdf` (and `-ar`) | Code du timbre, 2026 edition | DGI, file 3724 (ar 3718) | PDF pages 18, 44 |
| `CIDTA-2026-DGI.pdf` (and `-ar`) | Code des impôts directs et taxes assimilées, 2026 edition | DGI, category 803 (ar file 3720) | PDF page 75 |

JO URLs follow `https://www.joradp.dz/FTP/jo-francais/<year>/F<year><issue>.pdf`
and `https://www.joradp.dz/FTP/jo-arabe/<year>/A<year><issue>.pdf`. DGI files:
`https://www.mfdgi.gov.dz/files/803/2026/<id>/…` (French, category 803) and
`https://www.mfdgi.gov.dz/files/802/2026/<id>/…` (Arabic, category 802), listed by
`https://www.mfdgi.gov.dz/index.php?option=com_dropfiles&view=frontfiles&format=json&id=803`.

SHA-256:

```
7f4edae6748a9a95622cf15954f6ab2e969d4b02d7e742a29ded07e648d0f361  JO-2004-041-loi-04-02-pratiques-commerciales.pdf
d854b7f09d791a723ef14dfd08f8c8eab476a424c66b6abda5d0299733987da7  JO-2004-041-loi-04-02-pratiques-commerciales-ar.pdf
9d2465c6172eea1ccf5ee60073d1cd744f7294268f451e657efc3374bc8b3316  JO-2010-046-loi-10-06-pratiques-commerciales.pdf
34c7fea95b8084db7bf4dd867b788f2d29ffa871f64776ae69d58fd9b3ad21c8  JO-2010-046-loi-10-06-pratiques-commerciales-ar.pdf
471a94f917d04764b6b8b29bc11750eb29469caf09e79c36a00b78029585b7cd  JO-2017-076-loi-17-11-loi-de-finances-2018.pdf
3cb10ff69f6fd94fe16f2fcf3b76630b20e7a34017cefc4c0827483608e939c9  JO-2017-076-loi-17-11-loi-de-finances-2018-ar.pdf
d8c6f69616f81e06e38e96b9ec348265559261930b2b95a5a06f527086f522f7  JO-2018-042-loi-18-13-LFC-2018.pdf
f0d3fbdcddc3bd57e5c8e633d7c5106334b2131769b0c5635660a6ace15305d8  JO-2018-042-loi-18-13-LFC-2018-ar.pdf
af37569a98cb64ef0836e7a1faa8fb8d8af017ed7fcc2fa9e5f023fe8937009c  JO-2005-080-decret-05-468-facture.pdf
0e3b0ed702efe3c868683ea31e98213ebdedc79144d37575e687266edfa65a41  JO-2005-080-decret-05-468-facture-ar.pdf
19d4de953e84c7a0cebcaab41f6d143d9d75d28f142d262ab699d3466fa9b9af  JO-2016-010-decret-16-66-document-tenant-lieu-de-facture.pdf
ad1d2b0b729c86c69b8e52d940f033586755371b64df470c3ec1e7abe6efd9e1  JO-2016-010-decret-16-66-document-tenant-lieu-de-facture-ar.pdf
339342e26b1c8170f5123d2681f2c56f57b866fd33a0dde58eb6a5e874bbfdbb  JO-2014-030-arrete-01-08-2013-fausses-factures.pdf
1a00c12f954e5ef1b998e09351be3b4328eb63dfec562c22e1d5ef1fc260a4fc  JO-2014-030-arrete-01-08-2013-fausses-factures-ar.pdf
41d8c23335bc7b726d6edbd9c4ebc2e75355fce545735bea2b34aece1410d2bc  JO-2018-028-loi-18-05-commerce-electronique.pdf
36124ebc959f3bfef825ce9f2a04e892fe25bf8d6a5e8285d164c6afdb4568ff  JO-2018-028-loi-18-05-commerce-electronique-ar.pdf
585b4d509366502bb4d8dcf47930bd5f9d14dd18b159efa36eeb21e2a6026301  JO-2015-033-decret-15-153-seuil-paiements-scripturaux.pdf
d6f0a1c15e184142ca1c0853051fd3671c0752a02cc5b20bc0fdb962a441fcac  JO-2015-033-decret-15-153-seuil-paiements-scripturaux-ar.pdf
d0da2a51d5375e4ebe15e7aa6faf99b9606039c307feb5a7f8758a1431cf2ba1  JO-2024-084-loi-de-finances-2025.pdf
743bac0b52280a37d022b17953ace7953aa1496f564c7338279430ea4290f701  JO-2024-084-loi-de-finances-2025-ar.pdf
e1f074005b7b3504029f06e972dd1f2550f2f1bf1fdc845dc7bfaaf81e977be2  JO-2025-088-loi-de-finances-2026.pdf
c20622b66aa2fd30b4d289a7bca05a31fa6f2f5c5f488ea62a6746d48a487cbd  JO-2025-088-loi-de-finances-2026-ar.pdf
e70ca080e74e5a52d1c550d3702bdb37809fcaa8ecb72236c044cb566b2025ba  CTCA-2026-DGI.pdf
9905aabce10b020b1470aba443b579cf498a791bb2054d0e1e9900dfcc079bb6  CTCA-2026-DGI-ar.pdf
7d957ecb0ed4033cb81df694b0ea0527434f2e716b7506b0fa141273e692259e  CPF-2026-DGI.pdf
c87ad4a206a626d5d0313676102966e53bae31c5df6ae9936275498ba58b40e1  CPF-2026-DGI-ar.pdf
193ac7d00fe9138a195dc180514139084a81daad342ef733e9e718dedd2f3e80  Code-du-timbre-2026-DGI.pdf
91aa37873ba0c8bac53980054f9d4124ceb1c9d65da506acb57610e1a6683061  Code-du-timbre-2026-DGI-ar.pdf
61dd4045df6e3e33e821c9f580911344ca28a9637d2608f3e707e19e06de8b05  CIDTA-2026-DGI.pdf
3c6e228025b409a7a568d8b2a83d316c3fd80d1f1c85d79efc2ac955a2dbb891  CIDTA-2026-DGI-ar.pdf
```

## The obligation to invoice

- **Loi 04-02, art. 10**, as rewritten by loi 10-06 art. 3 (page 10) and then by
  LFC 2018 art. 4 (page 8): every sale of goods or service between economic agents
  carrying on the activities of art. 2 "doit faire l'objet d'une facture ou d'un
  document en tenant lieu"; the seller must issue it and the buyer must ask for it,
  "dès la réalisation de la vente ou de la prestation de services". Sales to a
  consumer: a till receipt or a voucher; an invoice if the customer asks.
  LF 2018 art. 120 and LFC 2018 art. 4 add a "facture espèces" and till receipt for
  sales of tobacco products by approved makers or distributors to retailers.
- **Art. 2** (rewritten by loi 10-06 art. 2): production (including farming and
  livestock), distribution (including importers reselling as is), services,
  crafts and fishing, by any economic agent whatever its legal form.
- **Art. 11**: the delivery note may replace the invoice for repeated, regular
  sales to the same customer, with a monthly summary invoice referring to the
  delivery notes.
- **Art. 12** (rewritten by LFC 2018 art. 4): invoice, delivery note, summary
  invoice, transfer note and till receipt are made out under conditions set by
  regulation, that is décret 05-468.
- **Art. 13**: the invoice is shown on first demand of the authorised officers.
- **Penalties**: art. 33: breach of art. 10, 11 or 13 is "défaut de facturation",
  a fine of 80% of the amount that should have been invoiced. Art. 34 (page 6):
  breach of art. 12 is "facture non conforme", 10,000 to 50,000 DA, **unless** the
  defect concerns "le nom ou la raison sociale du vendeur ou de l'acheteur, leur
  numéro d'identification fiscale, leur adresse, la quantité, la dénomination
  précise et le prix unitaire, hors taxes", whose omission counts as défaut de
  facturation.
- **VAT**: code des taxes sur le chiffre d'affaires, art. 64 (PDF page 41): a VAT
  payer supplying another VAT payer must issue an invoice or a document standing
  for it, showing the VAT separately; whoever mentions VAT not actually paid is
  personally liable; a taxpayer under the impôt forfaitaire unique may not mention
  VAT (sanction of art. 114).
- **E-commerce**: loi 18-05, art. 20 (page 7): every sale by electronic
  communication gives rise to an invoice made out by the e-supplier under the
  legislation in force; "Le e-consommateur peut exiger la facture sous forme de
  papier."

## Mandatory mentions of an invoice

From décret 05-468 unless stated otherwise (pages 17 to 18). The decree entered
into force six months after publication (art. 19) and repealed décret 95-305
(art. 20). The JO index lists no amendment of it.

About the seller (art. 3, 1°):

1. Surname and first name(s) of a natural person, or name or "raison sociale" of a
   legal person.
2. Address, telephone and fax numbers, and e-mail address if any.
3. Legal form and nature of the activity.
4. Share capital, if any.
5. Trade register number (registre du commerce).
6. Statistical identification number (NIS).
7. Method of payment and date of settlement of the invoice.
8. Date of issue and sequence number of the invoice.
9. Name and quantity of the goods sold and/or services rendered.
10. Unit price excluding taxes.
11. Total price excluding taxes.
12. Nature and rate of the taxes, duties and contributions due; VAT is not
    mentioned if the buyer is exempt from it.
13. Total price including all taxes, in figures and in words.

About the buyer (art. 3, 2°):

14. Surname and first name(s), or name or "raison sociale".
15. Legal form and nature of the activity.
16. Address, telephone and fax numbers, and e-mail address if any.
17. Trade register number.
18. Statistical identification number (NIS).
19. If the buyer is a consumer: surname, first name(s) and address.

Other mentions:

20. **Tax identification number (NIF) of seller and buyer**: not in the list of
    décret 05-468 art. 3, but loi 04-02 art. 34 names "leur numéro d'identification
    fiscale" among the elements whose omission is défaut de facturation. For the
    buyer to deduct VAT, the supporting statement of CTCA art. 29 (PDF page 28)
    gives, for each supplier, the NIF, name, address, trade register number, date
    and reference of the invoice, amount and VAT deducted; NIF and trade register
    number "doivent être authentifiés selon la procédure en vigueur".
21. **VAT shown separately** (CTCA art. 64).
22. **Wet stamp and signature of the seller** (art. 4), except an invoice made out
    by telematic means under art. 11, which may not be used to settle public
    expenditure. Public-service operators issuing very many invoices may keep their
    usual form.
23. **Discounts**: the total including taxes includes "rabais, remises ou
    ristournes" determined at the sale (art. 5); art. 6 defines the three.
24. **Transport costs** not invoiced separately or not part of the unit price are
    listed in the margin (art. 7).
25. **Price supplements** (interest on credit sales, intermediaries'
    remuneration, commissions, brokerage, insurance premiums re-invoiced) are
    listed (art. 8).
26. **Deposits on returnable packaging** and costs advanced for a third party, when
    not invoiced separately (art. 9).
27. **Form** (art. 10): legible, no stain, erasure or overwriting; regular when
    taken from a stub book ("facturier"), "quelle que soit sa forme", **"ou établie
    sous la forme dématérialisée à travers le recours à un procédé informatique"**;
    the facturier is an "uninterrupted and chronological" series; a cancelled
    invoice is marked "facture annulée" diagonally.

Related documents (same decree):

- **Bon de transfert** (art. 12 to 13): moving one's own goods between one's own
  units without sale; dated and numbered; name, address and contacts, trade
  register number, nature and quantity, places of dispatch and destination,
  signature and wet stamp, name of the carrier.
- **Bon de livraison** (art. 14 to 16): only with an authorisation of the commerce
  administration; carries the number and date of that decision, the name and
  identity card number of the carrier, and the mentions of art. 3 and 4.
- **Facture récapitulative** (art. 17): monthly, per customer, issued at the end of
  the month, with the mentions of art. 3 and 4 and the numbers and dates of the
  delivery notes.
- **Bon de transaction commerciale** (décret 16-66, pages 3 to 4): the document
  standing for an invoice, for agriculture, fishing, aquaculture, crafts and
  trades; signature and stamp of the seller and signature of the buyer;
  designation, unit price, quantity, amount per item, total, deposits and costs
  advanced; from a stub book or "établi sous la forme électronique, dématérialisée
  … Il peut être transmis par voie télématique"; models annexed to the decree.

## Payment

- **Cash and VAT deduction** (CTCA art. 30, PDF page 29): no deduction when an
  invoice above 1,000,000 DA including taxes, per taxable operation, is paid in
  cash; allowed if the cash is paid into a bank or postal account.
- **Thresholds for non-cash payment** (décret 15-153, pages 5 to 6): payments of
  5,000,000 DA and more for real estate, and of 1,000,000 DA and more for listed
  goods (new vehicles and industrial equipment from dealers, yachts, precious
  stones and metals, antiques and works of art, auction sales) and for services of
  the non-financial businesses and professions of art. 4 of loi 05-01, must be made
  by cheque, transfer, card, direct debit, bill of exchange or promissory note.
  Art. 6: everyone must accept payment of invoices by these means. The JO index
  lists no amendment.
- **Stamp duty on receipts** (code du timbre art. 100, PDF page 18; footnote: last
  amended by LF 2023 art. 18 and LF 2025 art. 46): private documents "qui comportent
  libération ou qui constatent des paiements ou des versements de sommes" bear a
  stamp duty per 100 DA or fraction: above 300 DA up to 30,000 DA, 1 DA; above
  30,000 up to 100,000 DA, 1.5 DA; above 100,000 DA, 2 DA; at least 5 DA. **Whether
  an invoice marked as paid in cash falls under art. 100 is not stated in the
  article and was not confirmed**; the code's only other mentions of invoices (art.
  205 and PDF page 48) concern other cases.

## False invoices

Arrêté of 1 August 2013 (pages 7 to 8), applying art. 65 of loi de finances 2003
and art. 219 bis of the CIDTA: a "fausse facture" is made out without any delivery
or service; a "facture de complaisance" hides or disguises the identity or address
of suppliers or customers, or uses a fictitious identity or a front, for a real
operation. Tax fine: 50% of their value, for issuer and recipient (art. 4).

## Retention

Code des procédures fiscales, art. 64 (PDF page 44): books, accounting documents
and supporting documents kept ten years ("prévu par l'article 12 du code du
commerce"), from their date for supporting documents; other documents six years;
documents held electronically are kept in that form.

## Electronic invoicing

What exists:

- **Dematerialised invoice**: décret 05-468 art. 10 (since 2006) treats an invoice
  "établie sous la forme dématérialisée à travers le recours à un procédé
  informatique" as regular. Décret 16-66 says the same of the bon de transaction
  commerciale.
- **Telematic transmission**: décret 05-468 art. 11 allows invoices to be made out
  and sent "par voie télématique", "conformément aux modalités et procédures
  définies par arrêté conjoint des ministres chargés du commerce, des finances et
  des télécommunications". With such an invoice, the wet stamp and signature are
  not required (art. 4), except for public expenditure.
- **E-commerce**: loi 18-05 art. 20 (the consumer may ask for paper).
- **From 1 January 2027** (loi de finances 2026, art. 58 and 109; CTCA art. 51 bis,
  PDF page 38): a VAT payer recording sales **not invoiced** with till software or
  a till system must hold an undertaking of the publisher, or a certificate from
  an accredited body, that the software meets conditions of "inaltérabilité, de
  sécurisation, de conservation et d'archivage des données". The model and the
  terms are left to an arrêté of the minister of finance (CPF art. 20 ter, 2). Also
  from that date: CPF art. 20 ter (accounting files handed over in electronic form,
  to specifications set by arrêté; see `../accounting/README.md`) and art. 51
  sexies (publishers hand over code and data on request).

What was **not found**:

- **No electronic-invoice platform, mandatory electronic invoicing, or invoice file
  format** in any text read. Searched: finance laws 2019 (JO 2018/079), 2020
  (2019/081), LFC 2020 (2020/033), 2021 (2020/083), LFC 2021 (2021/044), 2022
  (2021/100), LFC 2022 (2022/053), 2023 (2022/089), 2024 (2023/086), 2025
  (2024/084) and 2026 (2025/088), and the 2026 CTCA, CPF, code du timbre and
  CIDTA, for "facture électronique", "facturation électronique", "électronique de
  facture", "dématérialisation des factures", "facture dématérialisée",
  "e-facture". No match concerns an invoice. (The finance laws 2019 to 2024 were
  read in the scratch area of this research and are not kept here.)
- **The joint arrêté of décret 05-468 art. 11** (telematic invoicing) was not found:
  a JO index title search for "facture" lists nine texts and none is it; the index
  has no descriptor "télématique" or "dématérialisation". It may not exist; this
  was not confirmed.
- **The arrêtés announced by loi de finances 2026** (till software certificate;
  technical specifications of accounting files) are not among the application texts
  of loi 25-17 in the JO index nor in the DGI's 2026 list, as of 2026-11-28.

## Rates and other tax mentions

- **VAT** (CTCA 2026, PDF page 17): normal rate 19% (art. 21; footnote: last
  amended by LF 2017 art. 26); reduced rate 9% (art. 23), for the goods and
  services the article lists. The footnote giving the source of art. 23 was not
  located; the rate is the one the DGI's consolidated 2026 code prints.
- **Wholesale customers' statement** (CIDTA art. 183 ter, PDF page 75): who sells
  "dans les conditions de gros" files a statement of customers with the annual
  returns. Read only in part.

## Not read or not confirmed

- The full lists of goods and services at the reduced VAT rate (CTCA art. 23) and
  the VAT exemptions; other special taxes that must appear on some invoices (for
  example the tax on tyres or on oils mentioned in the code) were not read.
- Décret 16-66 art. 8 was skipped by the text extraction (column order) and not
  read on the page image; its annexed models were not read.
- Whether the receipt stamp duty of code du timbre art. 100 applies to an invoice
  paid in cash.
- The practice of the commerce administration on the "document tenant lieu de
  facture" outside the sectors of décret 16-66.
- Arabic editions were downloaded but not read for this index; the French edition
  was read throughout.
