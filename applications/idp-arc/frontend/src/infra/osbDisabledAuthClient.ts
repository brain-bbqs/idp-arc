import type { IAuthClient } from '../core/ports/IAuthClient'

/** Thrown by every OSB call in a build with OSB turned off (VITE_DISABLE_OSB). */
export class OsbDisabled extends Error {
  constructor() {
    super('Open Source Brain is turned off in this build.')
    this.name = 'OsbDisabled'
  }
}

/**
 * OsbDisabledAuthClient: IAuthClient for a build with OSB turned off (VITE_DISABLE_OSB=true, as in
 * the GitHub Pages preview). It never contacts Keycloak: the user is never signed in, and asking
 * for a token rejects with OsbDisabled, so every OSB operation (workspaces, imports, runs, OSB's
 * DANDI endpoints) stops before any request is sent.
 */
export class OsbDisabledAuthClient implements IAuthClient {
  readonly tokenParsed = null

  async init(): Promise<boolean> {
    return false
  }

  async getToken(): Promise<string> {
    throw new OsbDisabled()
  }

  async getLoginUrl(): Promise<string> {
    throw new OsbDisabled()
  }

  async isReachable(): Promise<boolean> {
    return false
  }

  login(): void {
    console.info('[OSB] Sign-in is turned off in this build (VITE_DISABLE_OSB).')
  }

  logout(): void {}

  onSessionEnded(): void {}
}
