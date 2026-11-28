// What every test of the formats shares: the schemas of the standard, loaded
// once so that they can refer to each other; the test vectors of a format,
// read from the file other implementations read; and one way to judge a file.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

import { expectationOf, judge } from '../src/check.mjs'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
export const read = (...p) => readFileSync(path.join(root, ...p))
export const json = (...p) => JSON.parse(read(...p).toString('utf8'))

/** Every schema file under a folder of the repository, as [path from the root, parsed schema]. */
export function schemaFiles(...folder) {
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(path.join(root, dir)).sort()) {
      const rel = `${dir}/${name}`
      if (statSync(path.join(root, rel)).isDirectory()) walk(rel)
      else if (name.endsWith('.schema.json')) out.push([rel, json(rel)])
    }
  }
  walk(folder.join('/'))
  return out
}

export const ajv = new Ajv2020({ allErrors: true, strict: true })
addFormats(ajv)
// the common blocks and the parts of every format, known by their names before any is compiled
for (const [, schema] of [...schemaFiles('common', 'schema'), ...schemaFiles('formats')]) ajv.addSchema(schema)

/** The validator of a schema, by its name: urn:aos:common:0.1:party, urn:aos:format:firm:0.1:identity. */
export function validator(id) {
  const validate = ajv.getSchema(id)
  assert.ok(validate, `no schema named ${id}`)
  return validate
}
/** The validator of a part, by its type and the version it declares: 'firm.identity', '0.1'. */
export const partValidator = (type, version) => validator(`urn:aos:format:${type.split('.')[0]}:${version}:${type.split('.')[1]}`)
export const fits = (validate, value, what) => assert.ok(validate(value), `${what}: ${JSON.stringify(validate.errors?.[0])}`)

/** The test vectors of a format (formats/<format>/examples/vectors.json), with its trust store. */
export function vectorsOf(format) {
  const dir = path.join('formats', format, 'examples')
  const file = json(dir, 'vectors.json')
  return { dir, trust: json(dir, file.trust), vectors: file.vectors, file }
}
/** What the reference says of an example of a format: the core, then the format. */
export function judgeExample(format, name, options = {}) {
  const { dir, trust } = vectorsOf(format)
  return judge(read(dir, name), { trust, ...options })
}
/** The findings of a report as `code:segment`, sorted: how the tests name them. */
export const codes = (report) => report.findings.map((f) => `${f.code}${f.segment ? `:${f.segment}` : ''}`).sort()

/** One test per vector: the reference gives what the vector says, and every example file has its vector. */
export function holdToVectors(test, format, extension) {
  const { dir, vectors } = vectorsOf(format)
  for (const v of vectors) {
    test(`${v.file}: the verdict of its vector`, () => {
      assert.deepEqual(expectationOf(judgeExample(format, v.file)), v.expect)
    })
  }
  test(`every example of .${format} has its vector, and no vector names a file that is missing`, () => {
    const files = readdirSync(path.join(root, dir)).filter((f) => f.endsWith(extension)).sort()
    assert.deepEqual(files, vectors.map((v) => v.file).sort())
  })
  return vectors
}
