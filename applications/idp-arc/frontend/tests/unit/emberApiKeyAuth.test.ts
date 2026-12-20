// The EMBER-DANDI sign-in with a pasted API key (infra/emberApiKeyAuth.ts). Run: yarn test:unit
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { EmberApiKeyAuth } from '../../src/infra/emberApiKeyAuth'
import { EmberDandiDirectClient } from '../../src/infra/emberDandiDirectClient'
import { EMBER_API_KEY_REFUSED, EMBER_SIGN_IN } from '../../src/core/userMessages'

/** A Web Storage stand-in for Node, which has none by default. */
class MemoryStorage {
  private items = new Map<string, string>()
  getItem(k: string) { return this.items.get(k) ?? null }
  setItem(k: string, v: string) { this.items.set(k, v) }
  removeItem(k: string) { this.items.delete(k) }
}

const g = globalThis as unknown as { localStorage?: MemoryStorage; sessionStorage?: MemoryStorage }
const realFetch = globalThis.fetch
beforeEach(() => { g.localStorage = new MemoryStorage(); g.sessionStorage = new MemoryStorage() })
afterEach(() => { globalThis.fetch = realFetch; delete g.localStorage; delete g.sessionStorage })

/** EMBER's /api/users/me/: accepts only `good-key`. */
function fakeEmber() {
  const seen: { url: string; auth: string }[] = []
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const auth = (init.headers as Record<string, string>).Authorization
    seen.push({ url, auth })
    if (auth !== 'token good-key') return new Response('{"detail":"Invalid token."}', { status: 401 })
    return new Response(JSON.stringify({ username: 'ada', name: 'Ada L' }), { status: 200 })
  }) as typeof fetch
  return seen
}

test('a key EMBER accepts is checked as `token <key>`, kept in this browser, and survives a reload', async () => {
  const seen = fakeEmber()
  const auth = new EmberApiKeyAuth('/ember-proxy')
  assert.equal(auth.isConnected(), false)

  const account = await auth.connect('  good-key\n', true)

  assert.deepEqual(account, { username: 'ada', name: 'Ada L' })
  assert.deepEqual(seen, [{ url: '/ember-proxy/api/users/me/', auth: 'token good-key' }])
  assert.equal(auth.getToken(), 'good-key')
  assert.equal(g.localStorage!.getItem('ember_api_key'), 'good-key')
  assert.equal(new EmberApiKeyAuth('/ember-proxy').getToken(), 'good-key')
})

test('without "remember", the key is kept for the tab only', async () => {
  fakeEmber()
  const auth = new EmberApiKeyAuth('/ember-proxy')
  await auth.connect('good-key', false)
  assert.equal(g.localStorage!.getItem('ember_api_key'), null)
  assert.equal(g.sessionStorage!.getItem('ember_api_key'), 'good-key')
})

test('a key EMBER refuses is not kept, and the user is told to copy it again', async () => {
  fakeEmber()
  const auth = new EmberApiKeyAuth('/ember-proxy')
  await assert.rejects(auth.connect('typo', true), (err: Error) => err.message === EMBER_API_KEY_REFUSED)
  await assert.rejects(auth.connect('   ', true), (err: Error) => err.message === EMBER_API_KEY_REFUSED)
  assert.equal(auth.isConnected(), false)
  assert.equal(g.localStorage!.getItem('ember_api_key'), null)
})

test('logging out forgets the key everywhere', async () => {
  fakeEmber()
  const auth = new EmberApiKeyAuth('/ember-proxy')
  await auth.connect('good-key', true)
  auth.disconnect()
  assert.equal(auth.getToken(), null)
  assert.equal(new EmberApiKeyAuth('/ember-proxy').isConnected(), false)
})

test('EMBER refusing a key mid-upload asks the user to sign in to EMBER-DANDI again', async () => {
  fakeEmber()
  const ember = new EmberDandiDirectClient('/ember-proxy')
  await assert.rejects(ember.getDraftMetadata('revoked-key', '000777'), (err: Error) => err.message === EMBER_SIGN_IN)
})
