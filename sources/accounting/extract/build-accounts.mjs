// build-accounts.mjs <fr json> <ar json> <out>: the chart of accounts of the SCF, French from the text
// layer of the French edition, Arabic from the decoded text layer of the Arabic edition, with the titles
// that decoding broke replaced by what was read on the page images (CHECKED below).
import { readFileSync, writeFileSync } from 'node:fs'

const [frFile, arFile, out] = process.argv.slice(2)
const fr = JSON.parse(readFileSync(frFile, 'utf8'))
const ar = JSON.parse(readFileSync(arFile, 'utf8'))

// read on the page image of the Arabic edition, page given; replaces the decoded text
const CHECKED = {
  10: ['رأس المال و الاحتياطات، وما يماثلها', 45],
  106: ['الاحتياطات (القانونية، القانونية الأساسية، العادية، المقننة)', 45],
  14: ['(متاح)', 46],
  158: ['المؤونات الأخرى للأعباء – الخصوم غير الجارية', 46],
  19: ['(متاح)', 46],
  20: ['التثبيتات المعنوية', 46],
  215: ['المنشآت التقنية، المعدات والأدوات الصناعية', 46],
  24: ['(متاح)', 47],
  25: ['(متاح)', 47],
  262: ['سندات المساهمة الأخرى', 47],
  265: ['سندات المساهمة المقومة بواسطة المعادلة (المؤسسات المشاركة)', 47],
  272: ['السندات التي تمثل حق الدين الدائن (السندات والقسائم)', 47],
  274: ['القروض و الحسابات الدائنة المترتبة على عقد إيجار – التمويل', 47],
  2805: ['اهتلاك الامتيازات والحقوق المماثلة، والبراءات، والرخص والعلامات', 47],
  2807: ['اهتلاك فارق الاقتناء (goodwill)', 47],
  2903: ['خسائر القيمة عن مصاريف البحث والتنمية القابلة للتثبيت', 47],
  358: ['المنتجات المتبقية أو المواد المسترجعة (النفايات، السقطات)', 48],
  37: ['المخزونات في الخارج (التي هي في الطريق، في المستودع أو في الإيداع)', 48],
  409: ['الموردون المدينون: التسبيقات والمدفوعات على الحساب، RRR الواجب الحصول عليه، و الحسابات الدائنة الأخرى', 48],
  418: ['الزبائن – المنتجات التي لم تعد فواتيرها بعد', 48],
  419: ['الزبائن الدائنون – التسبيقات المستلمة RRR المطلوب منحه والموجودات الأخرى الواجب إعدادها', 48],
  421: ['المستخدمون – الأجور المستحقة', 48],
  425: ['المستخدمون – التسبيقات والمدفوعات على الحساب الممنوحة', 48],
  426: ['المستخدمون – الودائع المستلمة', 48],
  427: ['المستخدمون – الاعتراضات على الأجور', 48],
  428: ['المستخدمون – الأعباء الواجب دفعها والمنتوجات المطلوب استلامها', 48],
  438: ['الهيئات الاجتماعية – الأعباء الواجب دفعها والمنتوجات المطلوب استلامها', 49],
  44: ['الدولة، والجماعات العمومية، والهيئات الدولية والحسابات الملحقة', 49],
  441: ['الدولة والجماعات العمومية الأخرى، الإعانات المطلوب استلامها', 49],
  442: ['الدولة، الضرائب والرسوم القابلة للتحصيل من أطراف أخرى', 49],
  444: ['الدولة – الضرائب على النتائج', 49],
  445: ['الدولة – الرسوم على رقم الأعمال', 49],
  448: ['الدولة، الأعباء الواجب دفعها والمنتجات المطلوب استلامها (خارج الضرائب)', 49],
  455: ['الشركاء – الحسابات الجارية', 49],
  456: ['الشركاء العمليات عن رأس المال', 49],
  457: ['الشركاء – الحصص الواجب دفعها', 49],
  458: ['الشركاء، العمليات التي تمت بالاشتراك معا أو في تجمع', 49],
  464: ['الديون عن عمليات اقتناء قيم منقولة توظيفية، وأدوات مالية مشتقة', 49],
  465: ['الحسابات الدائنة عن عمليات التنازل عن قيم منقولة توظيفية، وأدوات مالية مشتقة', 49],
  481: ['المؤونات – الخصوم الجارية', 49],
  496: ['خسائر القيمة عن حسابات مدينين مختلفين', 49],
  506: ['السندات، قسائم الخزينة وقسائم الصندوق القصيرة الأجل', 49],
  51: ['البنوك والمؤسسات المالية، وما يماثلها', 49],
  55: ['(متاح)', 50],
  56: ['(متاح)', 50],
  57: ['(متاح)', 50],
  607: ['المشتريات غير المخزنة من المواد، والتوريدات', 50],
  609: ['التخفيضات، والتنزيلات، والمحسومات المتحصل عليها عن مشتريات', 50],
  615: ['الصيانة والتصليحات، والرعاية', 50],
  624: ['نقل السلع والنقل الجماعي للمستخدمين', 50],
  631: ['أجور المستخدمين', 50],
  645: ['الضرائب والرسوم الأخرى (خارج الضرائب عن النتائج)', 50],
  656: ['الغرامات والعقوبات والإعانات الممنوحة، والهبات والتبرعات', 51],
  665: ['فارق التقييم عن أصول مالية – نواقص القيمة', 51],
  685: ['المخصصات للاهتلاكات والمؤونات وخسائر القيمة – الأصول الجارية', 51],
  686: ['المخصصات للاهتلاكات والمؤونات وخسائر القيمة – العناصر المالية', 51],
  70: ['المبيعات من البضائع والمنتجات المصنعة، الخدمات المقدمة والمنتوجات الملحقة', 51],
  706: ['تقديم الخدمات الأخرى', 51],
  723: ['تغيّر المخزونات الجارية', 51],
  724: ['تغيّر المخزونات من المنتجات', 51],
  74: ['إعانات الاستغلال', 51],
  753: ['أتعاب الحضور وأتعاب الإداريين أو المسير', 51],
  765: ['فارق التقييم عن الأصول المالية – فوائض القيمة', 52],
  77: ['العناصر غير العادية – المنتجات', 52],
  781: ['استرجاعات الاستغلال عن خسائر القيمة والمؤونات – الأصول غير الجارية', 52],
  785: ['استرجاعات الاستغلال عن خسائر القيمة والمؤونات – الأصول الجارية', 52],
  79: ['(متاح)', 52],
}
// French titles whose hyphen the text layer lost at a line break, as printed
const FR_PRINTED = {
  274: 'Prêts et créances sur contrat de location - financement',
  665: 'Ecart d’évaluation sur actifs financiers - moins-values',
}
const NOTES = {
  262: 'The Arabic edition prints this line under the number 261 (a misprint: 261 appears twice on page 47).',
}
const CLASSES_AR = {
  1: ['الصنف الأول – حسابات رؤوس الأموال', 45],
  2: ['الصنف 2 – حسابات التثبيتات', 46],
  3: ['الصنف 3 – حسابات المخزونات والمنتوجات قيد التنفيذ', 48],
  4: ['الصنف 4 – حسابات الغير', 48],
  5: ['الصنف 5 – الحسابات المالية', 49],
  6: ['الصنف 6 – حسابات الأعباء', 50],
  7: ['الصنف 7 – حسابات المنتوجات', 51],
}
const tidy = (s) => s.replace(/\)([^()]*)\(/g, '($1)').replace(/\s+/g, ' ').replace(/\s+([،؛.])/g, '$1').trim()
const accounts = fr.accounts.map((a) => {
  const checked = CHECKED[a.number]
  const decoded = ar[a.number]
  const arTitle = checked ? checked[0] : decoded ? tidy(decoded[0]) : null
  const arPage = checked ? checked[1] : decoded ? decoded[1] : null
  return {
    number: a.number,
    class: a.class,
    parent: a.parent,
    title: { fr: FR_PRINTED[a.number] ?? a.title.fr, ar: arTitle },
    available: a.available,
    source: { fr: { page: a.page }, ar: { page: arPage, read: checked ? 'page image' : 'text layer, compared with the page image' } },
    ...(NOTES[a.number] ? { note: NOTES[a.number] } : {}),
  }
})
const missing = accounts.filter((a) => !a.title.ar).map((a) => a.number)
if (missing.length) throw new Error('no Arabic title: ' + missing.join(' '))
const classes = fr.classes.map((c) => ({ class: c.class, title: { fr: c.title, ar: CLASSES_AR[c.class][0] }, source: { fr: { page: c.page }, ar: { page: CLASSES_AR[c.class][1] } } }))
const doc = {
  about: 'Nomenclature of accounts of the Algerian financial accounting system (SCF), three digits and more, as printed in the Journal officiel.',
  source: {
    text: 'Arrêté du 26 juillet 2008 fixant les règles d’évaluation et de comptabilisation, le contenu et la présentation des états financiers ainsi que la nomenclature et les règles de fonctionnement des comptes',
    basis: 'Loi n° 07-11 du 25 novembre 2007, art. 9; décret exécutif n° 08-156 du 26 mai 2008, art. 31',
    jo: { number: 19, date: '2009-03-25', pages: { fr: '40-45', ar: '45-52' } },
    files: { fr: 'JO-2009-019-arrete-26-07-2008-SCF-comptes.pdf', ar: 'JO-2009-019-arrete-26-07-2008-SCF-comptes-ar.pdf' },
    urls: { fr: 'https://www.joradp.dz/FTP/jo-francais/2009/F2009019.pdf', ar: 'https://www.joradp.dz/FTP/jo-arabe/2009/A2009019.pdf' },
  },
  rules: {
    mandatory: 'The two-digit accounts form the "cadre comptable", mandatory for every entity (312-1, page 39); entities may open any subdivision inside it. The three-digit list is "proposée" (312-1).',
    freeClasses: 'Classes 0, 8 and 9 are not part of the cadre and are used freely (312.3, page 40).',
  },
  classes,
  accounts,
}
writeFileSync(out, JSON.stringify(doc, null, 2) + '\n')
console.log(`${accounts.length} accounts, ${Object.keys(CHECKED).length} Arabic titles taken from the page images`)
