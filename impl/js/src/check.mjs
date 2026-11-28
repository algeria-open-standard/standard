// One verdict for a file: what the core says of it (container.mjs), then what
// its format adds. The tool, the tests and the test vectors all judge a file
// through this function, so that they cannot disagree.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { checkBooks, describeBooks } from './books.mjs'
import { verify } from './container.mjs'
import { checkFirm } from './firm.mjs'
import { checkHr, describeHr } from './hr.mjs'
import { checkInvoice } from './invoice.mjs'

/** The formats whose rules this implementation holds: of any other, it says that the content was not checked. */
export const FORMATS_HELD = ['hr', 'firm', 'books', 'invoice']

/**
 * Verifies a file and applies the rules of its format. `earlier` (a .firm the
 * reader already holds) and `firm` (the card of the seller of an invoice) are
 * what two formats compare a file with.
 */
export function judge(bytes, { trust = { keys: [] }, checkSeals = true, received = [], earlier = null, firm = null } = {}) {
  const report = verify(bytes, { trust, checkSeals, received })
  if (!report.segments.length) return report
  // whether the rules of the format were applied to what the parts say (core, 5, rule 6)
  report.content = FORMATS_HELD.includes(report.format) ? 'checked' : 'not-checked'
  let more = []
  if (report.content === 'not-checked') {
    more.push({ level: 'warning', code: 'content-not-checked', message: `this reader does not hold the rules of the format "${report.format}": the container, the digests, the chain and the seals were verified, what the parts say was not` })
  }
  if (report.format === 'hr') {
    more = checkHr(bytes)
    report.hr = describeHr(bytes)
  }
  if (report.format === 'firm') more = checkFirm(bytes, { report, earlier })
  if (report.format === 'invoice') more = checkInvoice(bytes, { firm })
  if (report.format === 'books') {
    more = checkBooks(bytes)
    report.books = describeBooks(bytes)
  }
  report.findings.push(...more)
  if (more.some((f) => f.level === 'error')) report.valid = false
  return report
}

/**
 * What a test vector holds of a verdict: the five answers, the state of each
 * segment with the time of each of its seals, and the findings by code, level
 * and segment. Messages are not part of a vector: they are an implementation's
 * own words.
 */
export function expectationOf(report) {
  return {
    valid: report.valid,
    sealed: report.sealed,
    integrity: report.integrity,
    chain: report.chain ?? null,
    origin: report.origin ?? null,
    segments: report.segments.map((s) => ({
      sequence: s.sequence,
      sealing: s.sealing,
      seals: s.seals.map((x) => (x.time?.status === 'proven' || x.time?.status === 'received' ? { time: x.time.status, at: x.time.at } : { time: x.time?.status ?? null })),
    })),
    findings: report.findings.map((f) => ({ code: f.code, level: f.level, segment: f.segment ?? null })).sort((a, b) => (a.segment ?? 0) - (b.segment ?? 0) || a.code.localeCompare(b.code)),
  }
}

const yes = (v) => (v ? 'yes' : '**no**')
const count = (list) => {
  const seen = new Map()
  for (const f of list) {
    const key = `\`${f.code}\`${f.segment ? ` (${f.segment})` : ''}`
    seen.set(key, f.level)
  }
  return [...seen].map(([key, level]) => (level === 'error' ? `error ${key}` : key)).join(', ') || 'none'
}
const times = (segments) => {
  const all = segments.flatMap((s) => s.seals.map((x) => (x.at ? `${x.time} ${x.at}` : x.time)).filter(Boolean))
  return [...new Set(all)].join('; ') || 'no seal'
}

/** The table of verdicts of a format's README, written from its vectors: one row per example file. */
export function table(vectors) {
  const rows = vectors.map((v) => {
    const e = v.expect
    return `| \`${v.file}\` | ${yes(e.valid)} | ${e.sealed} | ${e.integrity} | ${e.chain} | ${e.origin} | ${e.segments.map((s) => s.sealing).join(', ')} | ${times(e.segments)} | ${count(e.findings)} |`
  })
  return ['| File | Valid | Sealed | Integrity | Chain | Origin | Segments | Time of the seals | Findings (segment) |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |', ...rows].join('\n')
}

const START = '<!-- vectors: written by examples/build.mjs from examples/vectors.json; do not edit by hand -->'
const END = '<!-- /vectors -->'

/**
 * The vectors of a format, as the file examples/vectors.json holds them.
 * `expect` maps each example file to what a conforming reader must say of it.
 * It is written by hand in the build script of the examples: the reference is
 * held to it by its tests, it does not compute it.
 */
export function vectorsOf({ format, about, expect }) {
  return {
    about,
    format,
    trust: 'trust.json',
    how: `For each file: verify it with the trust store named here and apply the rules of the format (formats/${format}/README.md). A conforming reader gives these answers, these states of the segments and these findings, by code, level and segment; the wording of a finding is its own. A seal whose time is "proven" gives the moment a directory witnessed.`,
    vectors: Object.entries(expect).map(([file, e]) => ({ file, expect: e })),
  }
}

/** The README of a format with the table of its vectors between the marks. */
export function withTable(readme, vectors) {
  const a = readme.indexOf(START)
  const b = readme.indexOf(END)
  if (a < 0 || b < 0) throw new Error('the README has no place marked for the table of vectors')
  return `${readme.slice(0, a)}${START}\n\n${table(vectors)}\n\n${readme.slice(b)}`
}

/** Writes examples/vectors.json and the table of the README of a format. */
export function writeVectors(formatDir, spec) {
  const value = vectorsOf(spec)
  writeFileSync(path.join(formatDir, 'examples', 'vectors.json'), JSON.stringify(value, null, 2) + '\n')
  const readme = path.join(formatDir, 'README.md')
  writeFileSync(readme, withTable(readFileSync(readme, 'utf8'), value.vectors))
  return value
}

/**
 * A short way to write what is expected of a file, for the build scripts:
 * v(valid, sealed, integrity, origin, segments, findings), where a segment is
 * 'sealed' | 'unsealed' | 'invalid' followed by the time of each of its seals
 * (['sealed', 'declared'], ['sealed', ['proven', '2026-06-30T15:00:07Z']]),
 * and a finding is [code, level, segment].
 */
export function v(valid, sealed, integrity, origin, segments, findings = [], chain = 'complete') {
  return {
    valid,
    sealed,
    integrity,
    chain,
    origin,
    segments: segments.map(([sealing, ...seals], i) => ({ sequence: i + 1, sealing, seals: seals.map((t) => (Array.isArray(t) ? { time: t[0], at: t[1] } : { time: t })) })),
    findings: findings.map(([code, level, segment]) => ({ code, level, segment: segment ?? null })).sort((a, b) => (a.segment ?? 0) - (b.segment ?? 0) || a.code.localeCompare(b.code)),
  }
}
