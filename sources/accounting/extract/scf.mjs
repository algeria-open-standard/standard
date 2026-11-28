// scf.mjs <SCF order pdf> <out json>: the nomenclature of accounts of the arrêté of 26 July 2008
// (JO n° 19 of 25 March 2009, pages 40 to 45) read from the text layer, one entry per account,
// with the printed page each account was read on.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const [pdf, out] = process.argv.slice(2)
const FIRST = 40
const LAST = 45
const accounts = []
const classes = []
for (let page = FIRST; page <= LAST; page++) {
  let text = execFileSync('pdftotext', ['-enc', 'UTF-8', '-f', String(page), '-l', String(page), pdf, '-']).toString('utf8')
  // keep only the three-digit nomenclature: it starts on page 40 at its title and ends on page 45 at chapter II
  if (page === FIRST) text = text.slice(text.indexOf('1 - CLASSE 1'))
  if (page === LAST) text = text.slice(0, text.indexOf('CHAPITRE II'))
  text = text
    .replace(/28 Rabie El Aouel 1430\s+25 mars 2009/g, ' ')
    .replace(/JOURNAL OFFICIEL DE LA REPUBLIQUE ALGERIENNE N° 19/g, ' ')
    .replace(/^\s*\d{2}\s*$/gm, ' ') // the page number alone on its line
    .replace(/\s+/g, ' ')
  // the head of a class: "1 - CLASSE 1 - COMPTES DE CAPITAUX"
  text = text.replace(/(\d) - CLASSE \d - ([A-ZÉÈ' ]+?)(?= \d{2} )/g, (_, n, title) => {
    classes.push({ class: Number(n), title: title.trim(), page })
    return ' '
  })
  // an account: a number of two to four digits, then its title up to the next number
  const re = /(?:^|\s)(\d{2,4}) ((?:(?!\s\d{2,4} [A-ZÉÈ(a-zéè]).)+)/g
  for (const m of text.matchAll(re)) accounts.push({ number: m[1], title: m[2].trim(), page })
}
const byNumber = new Map(accounts.map((a) => [a.number, a]))
const list = accounts.map((a) => {
  let parent = null
  for (let n = a.number.length - 1; n >= 2; n--) if (byNumber.has(a.number.slice(0, n))) { parent = a.number.slice(0, n); break }
  const available = /^\((d|D)isponible\)$/.test(a.title)
  return { number: a.number, class: Number(a.number[0]), parent, title: { fr: a.title, ar: null }, available, page: a.page }
})
const dup = list.filter((a, i) => list.findIndex((b) => b.number === a.number) !== i)
if (dup.length) throw new Error('read twice: ' + dup.map((d) => d.number).join(', '))
writeFileSync(out, JSON.stringify({ classes, accounts: list }, null, 2) + '\n')
console.log(`${classes.length} classes, ${list.length} accounts`)
