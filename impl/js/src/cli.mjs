#!/usr/bin/env node
// The reference tool of the Algeria Open Standard.
//
//   aos keygen --out key.json [--alg EdDSA|ES256]
//       makes a key pair on this machine. key.json holds the private key and
//       must never leave its holder; key.pub.json is what to publish.
//   aos add --dir <folder> --issuer issuer.json --out file.hr
//           [--onto earlier.hr] [--trust trust.json] [--format hr|firm|books|invoice] [--profile <profile>]
//           [--salt | --no-salt]
//       writes the parts/ and files/ of a folder as a new segment, unsealed,
//       after the segments of an earlier file when one is given. The header
//       declares the version of the format this tool writes (.hr 0.2, the
//       others 0.1); a part of the folder that declares another is written as
//       it is, with a warning. Each part 0.2 of a .hr that has no salt is
//       given one (a random value that keeps a withheld part from being
//       guessed: spec/core.md, 3.4); --no-salt writes the parts as they are,
//       --salt gives one to the parts of the other formats too.
//   aos seal file.hr --key key.json --out sealed.hr
//       seals the last segment of a file, which was written unsealed. Its
//       header is not touched.
//   aos seal --dir <folder> --issuer issuer.json --key key.json --out file.hr [--onto …]
//       both at once: writes the segment and seals it.
//   aos prove --key key.json --challenge "<challenge>"
//       answers the challenge of a key directory: proves that you hold the
//       private key of the public key you deposited. Prints the proof to paste.
//   aos witness file.hr --key key.json --directory https://<directory> --out witnessed.hr
//           [--segment <n>] [--trust trust.json]
//       has the seal you made on a segment (the last one, unless --segment says
//       otherwise) witnessed by a key directory: sends it the fingerprint of the
//       seal, signed with your key, and keeps its receipt beside the seal. The
//       directory sees neither the file nor its header. With --trust, a receipt
//       of a directory named there is checked against its key before it is kept.
//   aos verify file.hr [--trust trust.json] [--json] [--no-seals] [--earlier card.firm] [--firm card.firm]
//       says whether the file is valid, how much of it is sealed, and the
//       three answers: integrity, chain, origin; for each seal, whether its
//       time is proven by a directory or only declared. --no-seals reads as
//       software that does not verify seals must: it says they were not checked.
//       For a .firm, --earlier gives the card of the same company the reader
//       already holds: bank details that differ from it are said.
//       For a .invoice, --firm gives the company card of the seller: the
//       account to pay is compared with its bank details.
//       Exit code: 0 valid and every segment sealed, 3 valid but not wholly
//       sealed (or seals not checked), 2 not valid.
//   aos withhold file.hr --drop 1:parts/payroll/2025.json [--drop …] --out public.hr
//       gives a copy without some parts; the seals stay valid.
//   aos withhold file.hr --keep-months 2032-04,2032-05,2032-06 [--drop …] --out copy.hr
//       for a .hr: of the payslips, keeps those of the months named and
//       withholds the parts that hold the others. A part written by year that
//       holds a month to keep together with others is not cut: the tool says so.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { BOOKS } from './books.mjs'
import { judge } from './check.mjs'
import { append, attachReceipt, sealLast, sealsOf, withhold, withSalts } from './container.mjs'
import { FIRM } from './firm.mjs'
import { HR, keepMonths } from './hr.mjs'
import { INVOICE } from './invoice.mjs'
import { generateKey, keyId, prove, publicJwk } from './seal.mjs'
import { witnessRequest } from './witness.mjs'

function options(argv) {
  const opts = { _: [], drop: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) opts._.push(a)
    else if (a === '--drop') opts.drop.push(argv[++i])
    else if (a === '--json' || a === '--no-seals' || a === '--salt' || a === '--no-salt') opts[a.slice(2)] = true
    else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) opts[a.slice(2)] = argv[++i]
    else opts[a.slice(2)] = true
  }
  return opts
}
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
// the formats this tool knows, with the profile it writes when none is given
const FORMATS = { hr: HR, firm: FIRM, books: BOOKS, invoice: INVOICE }
const MEDIA = { '.json': 'application/json', '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.txt': 'text/plain' }

/** The parts of a folder: parts/**.json carry their own type; files/** are attached documents. */
export function partsOf(dir) {
  const out = []
  const walk = (sub) => {
    for (const name of readdirSync(path.join(dir, sub)).sort()) {
      const rel = `${sub}/${name}`
      if (statSync(path.join(dir, rel)).isDirectory()) walk(rel)
      else {
        const data = readFileSync(path.join(dir, rel))
        const type = sub.startsWith('parts') ? JSON.parse(data.toString('utf8')).type : 'file'
        if (typeof type !== 'string') throw new Error(`${rel}: a part must say its "type"`)
        out.push({ path: rel, type, mediaType: MEDIA[path.extname(name).toLowerCase()] ?? 'application/octet-stream', data })
      }
    }
  }
  for (const sub of ['parts', 'files']) if (existsSync(path.join(dir, sub))) walk(sub)
  return out
}

const commands = {
  keygen(opts) {
    if (typeof opts.out !== 'string') throw new Error('--out: where to write the private key')
    if (existsSync(opts.out)) throw new Error(`${opts.out} exists: a key is never overwritten`)
    const key = generateKey(opts.alg === 'ES256' ? 'ES256' : 'EdDSA')
    writeFileSync(opts.out, JSON.stringify(key, null, 2) + '\n', { mode: 0o600 })
    const pub = opts.out.replace(/\.json$/, '') + '.pub.json'
    writeFileSync(pub, JSON.stringify({ kid: keyId(key), jwk: publicJwk(key) }, null, 2) + '\n')
    console.log(`private key: ${opts.out} (keep it; it never leaves you)\npublic key:  ${pub}\nkey id:      ${keyId(key)}`)
  },

  prove(opts) {
    if (typeof opts.key !== 'string' || typeof opts.challenge !== 'string') throw new Error('usage: aos prove --key key.json --challenge "<the challenge the directory gave>"')
    if (!opts.challenge.startsWith('aos-directory-proof:')) throw new Error('this is not a challenge of a key directory: sign nothing else with your seal key')
    console.log(prove(opts.challenge, json(opts.key)))
  },

  add(opts) {
    for (const need of ['dir', 'issuer', 'out']) if (typeof opts[need] !== 'string') throw new Error(`--${need} is required`)
    const known = FORMATS[opts.format ?? 'hr']
    const format = known ? { ...known, ...(opts.profile ? { profile: opts.profile } : {}) } : { id: opts.format, version: '0.1', ...(opts.profile ? { profile: opts.profile } : {}) }
    const sealed = typeof opts.key === 'string'
    if (opts.salt && opts['no-salt']) throw new Error('--salt and --no-salt: choose one')
    // a part of a .hr may be withheld by the person: each part of the version this tool writes is given a salt.
    // A part 0.1 of a .hr has no place for one. The other formats are given salts when asked.
    const isHr = known?.id === 'hr'
    const wanted = opts['no-salt'] ? () => false : isHr ? (p, value) => value.version === known.version : opts.salt ? () => true : () => false
    const { parts, salted } = withSalts(partsOf(opts.dir), { want: wanted })
    if (salted.length) console.error(`a salt was given to ${salted.length} part(s): ${salted.join(', ')}`)
    // a writer writes the parts in the version of the format it declares: say it when the folder holds another
    if (known) {
      for (const p of parts) {
        if (p.type === 'file') continue
        const version = JSON.parse(p.data.toString('utf8')).version
        if (version !== format.version) console.error(`warning: ${p.path} declares version ${JSON.stringify(version)} of the part; this tool writes .${format.id} ${format.version}, and a reader will read the part by the version it declares (formats/${format.id}/README.md)`)
      }
    }
    const bytes = append(typeof opts.onto === 'string' ? readFileSync(opts.onto) : null, {
      format,
      issuer: json(opts.issuer),
      producer: { name: 'aos-reference', version: '0.3' },
      parts,
      keys: sealed ? [{ jwk: json(opts.key), kind: 'seal', role: 'issuer' }] : [],
      trust: typeof opts.trust === 'string' ? json(opts.trust) : { keys: [] },
    })
    writeFileSync(opts.out, bytes)
    console.log(`${opts.out}: ${bytes.length} bytes, ${sealed ? 'sealed' : 'not sealed'}`)
  },

  seal(opts) {
    if (typeof opts.key !== 'string' || typeof opts.out !== 'string') throw new Error('usage: aos seal file --key key.json --out sealed\n   or, to write a segment and seal it at once: aos seal --dir <folder> --issuer issuer.json --key key.json --out file')
    // a folder: the segment is written and sealed at once
    if (typeof opts.dir === 'string') return commands.add(opts)
    const [file] = opts._.slice(1)
    if (!file) throw new Error('which file?')
    const bytes = sealLast(readFileSync(file), [{ jwk: json(opts.key), kind: 'seal', role: 'issuer' }])
    writeFileSync(opts.out, bytes)
    console.log(`${opts.out}: ${bytes.length} bytes, last segment sealed`)
  },

  async witness(opts) {
    const [file] = opts._.slice(1)
    if (!file || typeof opts.key !== 'string' || typeof opts.directory !== 'string' || typeof opts.out !== 'string') throw new Error('usage: aos witness file --key key.json --directory https://<directory> --out witnessed [--segment <n>] [--trust trust.json]')
    const key = json(opts.key)
    const address = opts.directory.replace(/\/+$/, '')
    const directories = typeof opts.trust === 'string' ? (json(opts.trust).directories ?? []) : []
    let bytes = readFileSync(file)
    const { sequence, seals } = sealsOf(bytes, opts.segment === undefined ? undefined : Number(opts.segment))
    const mine = seals.filter((s) => s.keyId === keyId(key))
    if (mine.length === 0) throw new Error(`segment ${sequence} bears no seal made with this key: only the key that sealed asks for its seal to be witnessed`)
    for (const s of mine) {
      // the directory receives this and nothing else: a fingerprint, signed by the key that sealed
      const answer = await fetch(`${address}/witness`, { method: 'POST', headers: { 'Content-Type': 'application/jose' }, body: witnessRequest(s.entry, key, address) })
      const body = await answer.json().catch(() => ({}))
      if (!answer.ok || typeof body.receipt !== 'string') throw new Error(`the directory did not witness the seal: ${body.error?.code ?? answer.status}${body.error?.message ? ` (${body.error.message})` : ''}`)
      bytes = attachReceipt(bytes, { sequence, index: s.index, receipt: body.receipt, directories })
      const { witnessedAt, log } = JSON.parse(Buffer.from(body.receipt.split('.')[1], 'base64url').toString('utf8'))
      console.log(`segment ${sequence}, seal of key ${s.keyId}: witnessed on ${witnessedAt}, entry ${log.seq} of the log`)
    }
    writeFileSync(opts.out, bytes)
    console.log(`${opts.out}: ${bytes.length} bytes`)
  },

  verify(opts) {
    const [file] = opts._.slice(1)
    if (!file) throw new Error('which file?')
    const bytes = readFileSync(file)
    // the core, then the checks of the format: one verdict (check.mjs)
    const report = judge(bytes, {
      trust: typeof opts.trust === 'string' ? json(opts.trust) : { keys: [] },
      checkSeals: !opts['no-seals'],
      earlier: typeof opts.earlier === 'string' ? readFileSync(opts.earlier) : null,
      firm: typeof opts.firm === 'string' ? readFileSync(opts.firm) : null,
    })
    if (opts.json) console.log(JSON.stringify(report, null, 2))
    else {
      // never a bare "valid": how much is sealed is said in the same breath
      const SEALED = { all: 'sealed', some: 'PARTLY SEALED', none: 'NOT SEALED', 'not-checked': 'SEALS NOT CHECKED' }
      console.log(`${file}: ${report.valid ? `valid, ${SEALED[report.sealed]}` : 'NOT VALID'}  (integrity ${report.integrity}, chain ${report.chain ?? 'unknown'}, origin ${report.origin ?? 'unknown'})`)
      // a format whose rules this tool does not hold: said before anything else, so that "valid" is not read as more than it is
      if (report.content === 'not-checked') console.log(`CONTENT NOT CHECKED: this tool does not hold the rules of the format "${report.format}"; what the parts say was not verified`)
      // a .books file says before anything else whether it is the books of the entity or an extract of them
      if (report.books) {
        const year = report.books.financialYear ? `, financial year ${report.books.financialYear.from} to ${report.books.financialYear.to}` : ''
        console.log(report.books.scope === 'extract' ? `an EXTRACT of the books of ${report.books.entity ?? '?'}${year}: some entries, with no claim that the rest is here` : `the books of ${report.books.entity ?? '?'}${year}`)
      }
      for (const s of report.segments) {
        console.log(`\nsegment ${s.sequence}  ${s.issuer?.name ?? '?'}  ${s.createdAt ?? ''}  [${s.chain ?? '?'}, ${s.sealing}]`)
        if (s.sealing === 'unsealed') console.log('  no seal')
        if (s.sealing === 'not-checked') console.log('  seals not checked')
        for (const x of s.seals) {
          console.log(`  ${x.kind} ${x.valid ? 'valid' : 'INVALID'}  key ${x.keyId}  ${x.origin ? `${x.origin.level} ${x.origin.status}${x.origin.holder ? ` (${x.origin.holder.name}, ${x.origin.source})` : ''}` : ''}`)
          // when the seal was made: witnessed by a directory, or only what the segment says
          if (x.time) console.log(x.time.status === 'proven' ? `    time proven by ${x.time.by.name} at ${x.time.at} (entry ${x.time.log.seq} of its log)` : '    time declared')
        }
        for (const p of s.parts) console.log(`  ${p.state.padEnd(8)} ${p.path}`)
        // a .hr: the months whose payslips are there. Of a withheld part only the path above is known
        const hr = report.hr?.find((x) => x.sequence === s.sequence)
        if (hr) console.log(`  payslips of: ${hr.payslips.join(', ') || 'none'}${hr.withheld.length ? `  (${hr.withheld.length} part(s) withheld by the holder)` : ''}`)
      }
      if (report.findings.length) console.log('')
      for (const f of report.findings) console.log(`${f.level}${f.segment ? ` (segment ${f.segment})` : ''}: ${f.message}`)
    }
    process.exitCode = !report.valid ? 2 : report.sealed === 'all' ? 0 : 3
  },

  withhold(opts) {
    const [file] = opts._.slice(1)
    const months = typeof opts['keep-months'] === 'string' ? opts['keep-months'].split(',').map((m) => m.trim()).filter(Boolean) : null
    if (!file || typeof opts.out !== 'string' || (opts.drop.length === 0 && !months)) throw new Error('usage: aos withhold file --drop <segment>:<path> --out copy\n   or, for a .hr: aos withhold file.hr --keep-months 2032-04,2032-05 [--drop <segment>:<path>] --out copy.hr')
    const bytes = readFileSync(file)
    const drop = opts.drop.map((d) => {
      const m = /^(\d+):(.+)$/.exec(d)
      if (!m) throw new Error(`--drop ${d}: write it as <segment>:<path>, like 1:parts/payroll/2025.json`)
      return { sequence: Number(m[1]), path: m[2] }
    })
    // of the payslips, only those of the months named stay
    if (months) for (const d of keepMonths(bytes, months)) if (!drop.some((x) => x.sequence === d.sequence && x.path === d.path)) drop.push(d)
    writeFileSync(opts.out, withhold(bytes, drop))
    console.log(`${opts.out}: written without ${drop.length} part(s)`)
  },
}

// run as a program, not when imported by a test
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([a-zA-Z]:)/, '$1'))) {
  const opts = options(process.argv.slice(2))
  const command = commands[opts._[0]]
  if (!command) {
    console.log('usage: aos keygen | prove | add | seal | witness | verify | withhold   (see the head of src/cli.mjs)')
    process.exit(opts._[0] ? 1 : 0)
  }
  try {
    await command(opts)
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }
}
