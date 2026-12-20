/**
 * IEmberAuth: per-user authentication against EMBER-DANDI.
 *
 * Distinct from IAuthClient: that one authenticates the user to *this app* and OSB (Keycloak).
 * This one authorises the app to act against *EMBER-DANDI* as that user, so the researcher's own
 * copy of an upload lands in their own account.
 *
 * The researcher copies their personal API key from EMBER-DANDI's website and pastes it here, the
 * way Neurosift and NWB GUIDE do it. The key goes only to EMBER-DANDI (through IDP's same-origin
 * proxy), never to our backend or OSB.
 */
export interface EmberAccount { username: string; name: string | null }

export interface IEmberAuth {
  /** True when an API key is held. */
  isConnected(): boolean

  /**
   * Checks `apiKey` with EMBER-DANDI and keeps it when EMBER accepts it, in this browser when
   * `remember` (until disconnect()), otherwise for this tab only. Returns the key's account.
   * Throws a UserFacingError when EMBER refuses the key; nothing is kept then.
   */
  connect(apiKey: string, remember: boolean): Promise<EmberAccount>

  /** Identity EMBER-DANDI associates with the current key. Throws when not connected. */
  getAccount(): Promise<EmberAccount>

  /** Current API key, or null when not connected. Sent as `Authorization: token <key>`. */
  getToken(): string | null

  /** Forgets the key in this browser. Does not revoke it at EMBER. */
  disconnect(): void
}
