// A stand-in for a key directory, for the tests and the examples: it holds
// keys, keeps a public log, and witnesses seals as spec/trust.md, 5.8 says a
// directory does. It is not a directory: it validates nobody, keeps nothing
// between two runs, and its key is a test key.
import { createServer } from 'node:http'

import { keyId, publicJwk } from './seal.mjs'
import { directoryName, logEntry, makeReceipt, readWitnessRequest } from './witness.mjs'

const failure = (status, code, message) => ({ status, body: { error: { code, message } } })
/** A time as a log writes it: to the second. */
const toSecond = (time) => new Date(time).toISOString().replace(/\.\d+Z$/, 'Z')

export class StandInDirectory {
  /** `address` is where the directory answers (its host is its name), `key` its private JWK. */
  constructor({ address, key, name = 'stand-in directory' }) {
    this.host = directoryName(address)
    this.name = name
    this.key = key
    this.keys = new Map()
    this.log = []
    this.witnessed = new Map() // key identifier and fingerprint → receipt
  }

  /** What a verifier needs to believe the receipts of this directory: an entry of the "directories" of its trust store. */
  get asTrusted() {
    return { kid: keyId(this.key), jwk: publicJwk(this.key), name: this.name, address: this.host }
  }

  #write(at, kind, kid, holder, detail) {
    const entry = logEntry({ seq: this.log.length + 1, at: toSecond(at), kind, kid, holder, detail, previous: this.log.at(-1)?.hash ?? null })
    this.log.push(entry)
    return entry
  }

  /** Publishes a key: `jwk` (public or private, only the public half is kept) and its holder. */
  register({ jwk, holder, verification = 'documents' }, at) {
    const kid = keyId(jwk)
    this.keys.set(kid, { kid, jwk: publicJwk(jwk), holder, source: 'registry', verification, registeredAt: toSecond(at), validFrom: toSecond(at), validUntil: null, revokedAt: null, revocationReason: null })
    this.#write(at, 'key-registered', kid, { name: holder.name, identifiers: holder.identifiers }, { algorithm: jwk.kty === 'OKP' ? 'EdDSA' : 'ES256' })
    return this.keys.get(kid)
  }

  /** Marks a key as replaced from now on: it stays published. */
  close(kid, at) {
    const entry = this.keys.get(kid)
    entry.validUntil = toSecond(at)
    this.#write(at, 'key-closed', kid, { name: entry.holder.name, identifiers: entry.holder.identifiers }, {})
  }

  /** Revokes a key: it must no longer be believed from `since`, which may be before the day of the revocation. */
  revoke(kid, { since, reason = 'compromised' }, at) {
    const entry = this.keys.get(kid)
    entry.revokedAt = toSecond(since)
    entry.revocationReason = reason
    this.#write(at, 'key-revoked', kid, { name: entry.holder.name, identifiers: entry.holder.identifiers }, { reason, since: toSecond(since) })
  }

  /** The entry of a key, as a verifier puts it in its trust store. */
  entry(kid) {
    return this.keys.has(kid) ? { ...this.keys.get(kid) } : null
  }

  /** The public log, as GET /log.json gives it once the seal of the directory is taken off. */
  get publicLog() {
    return { size: this.log.length, head: this.log.at(-1)?.hash ?? null, entries: this.log }
  }

  /**
   * POST /witness. `body` is the request, a compact JWS. Returns
   * { status, body }: 201 with the receipt the first time a fingerprint is
   * witnessed, 200 with the same receipt every time after.
   */
  witness(body, now = new Date()) {
    const request = readWitnessRequest(body, this.host)
    if (request.problem) return failure(400, request.code, request.problem)
    const key = this.keys.get(request.kid)
    if (!key) return failure(404, 'unknown_key', 'this key is not in the directory')
    if (!request.holds(key.jwk)) return failure(403, 'signature_invalid', 'the request does not bear the signature of the key it names')
    const at = toSecond(now)
    // only a key that is believed today gets a receipt: not one replaced, not one revoked
    if (key.revokedAt || (key.validUntil && Date.parse(at) > Date.parse(key.validUntil))) return failure(403, 'key_not_active', 'this key is no longer active: its seals are not witnessed any more')
    // once for a key: asked again, the first receipt. A fingerprint another key asked for is witnessed apart, and that receipt is worth nothing to a reader
    const mark = request.kid + ' ' + request.fingerprint
    if (this.witnessed.has(mark)) return { status: 200, body: { receipt: this.witnessed.get(mark) } }
    // the public log names neither the key nor its holder: it says that a seal existed, not whose
    const entry = this.#write(at, 'seal-witnessed', null, null, { fingerprint: request.fingerprint })
    const receipt = makeReceipt({ fingerprint: request.fingerprint, kid: request.kid, witnessedAt: entry.at, directory: this.host, log: { seq: entry.seq, hash: entry.hash } }, this.key)
    this.witnessed.set(mark, receipt)
    return { status: 201, body: { receipt } }
  }

  /** Answers over HTTP on a port of this machine, for the tests of the tool. Returns the server; `clock` gives the time of each request. */
  serve(port = 0, clock = () => new Date()) {
    const server = createServer((req, res) => {
      const answer = (status, body) => {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' })
        res.end(JSON.stringify(body))
      }
      if (req.method === 'OPTIONS' && req.url === '/witness') {
        res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' })
        return res.end()
      }
      if (req.method === 'GET' && req.url === '/.well-known/aos/directory-key.json') return answer(200, { kid: keyId(this.key), jwk: publicJwk(this.key) })
      if (req.method === 'POST' && req.url === '/witness') {
        const chunks = []
        req.on('data', (c) => chunks.push(c))
        req.on('end', () => {
          const { status, body } = this.witness(Buffer.concat(chunks).toString('ascii'), clock())
          answer(status, body)
        })
        return
      }
      answer(404, { error: { code: 'not_found', message: 'nothing at this address' } })
    })
    return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)))
  }
}
