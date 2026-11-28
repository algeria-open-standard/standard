// ar.mjs <arabic pdf> <first> <last> [json]: the text layer of the Arabic edition, made readable:
// presentation forms folded (NFKC), tatweel and direction marks removed, and the few glyphs
// this issue's fonts encode as other characters replaced. With json, prints {number: [title, page]}
// for each account of the three-digit nomenclature.
import { execFileSync } from 'node:child_process'

const [pdf, first, last, mode] = process.argv.slice(2)
const FIX = [
  [/H/g, 'لم'], // ligature lam-mim
  [/p/g, '؛'], // Arabic semicolon
  [/ W(?=\S)/g, 'ين '], // ligature ya-nun, printed before the space that follows it
  [/W/g, 'ين'],
  [/•/g, 'بم'],
  [/¬/g, 'مم'],
  [/Ž/g, 'يم'],
  [/Ç/g, 'لح'],
]
const read = (page) => {
  let t = execFileSync('pdftotext', ['-enc', 'UTF-8', '-f', String(page), '-l', String(page), pdf, '-']).toString('utf8')
  t = t.normalize('NFKC').replace(/ـ/g, '').replace(/[‎‏‪-‮]/g, '')
  for (const [re, to] of FIX) t = t.replace(re, to)
  return t
}
if (mode !== 'json') {
  for (let page = Number(first); page <= Number(last); page++) console.log(`==== page ${page}\n${read(page)}`)
} else {
  const out = {}
  for (let page = Number(first); page <= Number(last); page++) {
    const t = read(page).replace(/\s+/g, ' ')
    for (const m of t.matchAll(/-\s*(\d{2,4})\s*([^؛.\-\d*]+?)\s*(?=[؛.]|\s-\s*\d|$)/g)) {
      if (!out[m[1]]) out[m[1]] = [m[2].trim(), page]
    }
  }
  console.log(JSON.stringify(out, null, 1))
}
