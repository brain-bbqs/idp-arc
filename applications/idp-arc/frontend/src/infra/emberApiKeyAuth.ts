import type { EmberAccount, IEmberAuth } from '../core/ports/IEmberAuth'
import { EMBER_API_KEY_REFUSED, EMBER_UNREACHABLE, UserFacingError } from '../core/userMessages'

/**
 * EMBER-DANDI sign-in with the researcher's personal API key, pasted in the Login dialog.
 *
 * The key is checked against `/api/users/me/` before it is kept, so a typo shows at once rather
 * than as a failed upload. It is kept in localStorage when the researcher asks to be remembered
 * (as Neurosift and NWB GUIDE do), otherwise in sessionStorage, which ends with the tab. Either way
 * it never leaves the browser except to EMBER-DANDI. DANDI API keys don't expire; Log out forgets
 * it here, and the researcher can regenerate it on EMBER-DANDI to revoke it.
 */

const KEY = 'ember_api_key'

/** The `Authorization` header EMBER-DANDI (dandi-archive) takes for an API key. */
export function emberApiKeyHeader(apiKey: string): string {
  return `token ${apiKey}`
}

function storages(): Storage[] {
  try {
    return [localStorage, sessionStorage]
  } catch {
    return []
  }
}

function readStored(): string | null {
  for (const s of storages()) {
    try {
      const v = s.getItem(KEY)
      if (v) return v
    } catch { /* blocked storage */ }
  }
  return null
}

function clearStored(): void {
  for (const s of storages()) {
    try { s.removeItem(KEY) } catch { /* blocked storage */ }
  }
}

export class EmberApiKeyAuth implements IEmberAuth {
  private apiKey: string | null
  private readonly apiBase: string

  /** `apiBase`: IDP's same-origin `/ember-proxy` (see EMBER_FETCH_BASE in container.ts). */
  constructor(apiBase: string) {
    this.apiBase = apiBase
    this.apiKey = readStored()
  }

  isConnected(): boolean {
    return this.apiKey !== null
  }

  getToken(): string | null {
    return this.apiKey
  }

  async connect(apiKey: string, remember: boolean): Promise<EmberAccount> {
    const key = apiKey.trim()
    if (!key) throw new UserFacingError(EMBER_API_KEY_REFUSED, 'No API key was entered')
    const account = await this.accountFor(key)
    clearStored()
    try {
      (remember ? localStorage : sessionStorage).setItem(KEY, key)
    } catch {
      /* blocked storage: the in-memory copy still works for this page load */
    }
    this.apiKey = key
    return account
  }

  async getAccount(): Promise<EmberAccount> {
    if (!this.apiKey) throw new Error('Not connected to EMBER-DANDI.')
    return this.accountFor(this.apiKey)
  }

  disconnect(): void {
    this.apiKey = null
    clearStored()
  }

  private async accountFor(key: string): Promise<EmberAccount> {
    let res: Response
    try {
      res = await fetch(`${this.apiBase}/api/users/me/`, { headers: { Authorization: emberApiKeyHeader(key) } })
    } catch (err) {
      throw new UserFacingError(EMBER_UNREACHABLE, `EMBER-DANDI could not be reached: ${String(err)}`)
    }
    if (res.status === 401 || res.status === 403) {
      throw new UserFacingError(EMBER_API_KEY_REFUSED, `EMBER-DANDI refused the API key (HTTP ${res.status})`)
    }
    if (!res.ok) throw new UserFacingError(EMBER_UNREACHABLE, `Could not read the EMBER-DANDI account (HTTP ${res.status})`)
    const body = await res.json()
    return { username: body.username, name: body.name ?? null }
  }
}
