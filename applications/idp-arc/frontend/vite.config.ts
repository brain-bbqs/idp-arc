import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import http from 'node:http'
import https from 'node:https'
import { dandiInstance } from './src/core/dandiInstances'

// Must use loadEnv(), not process.env — Vite doesn't load .env into process.env for this
// file, so process.env here silently falls back to the production domain.
const env = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '')
const OSB_DOMAIN = env.VITE_OSB_BASE_DOMAIN || 'v2dev.opensourcebrain.org'
const OSB_SCHEME = env.VITE_OSB_PROTOCOL || 'https'

const OSB_WEB_ORIGIN = `${OSB_SCHEME}://www.${OSB_DOMAIN}`
// Throws at start for a VITE_DANDI_INSTANCE that isn't one of the three.
const DANDI_INSTANCE = dandiInstance(env.VITE_DANDI_INSTANCE)
const DANDI_API_ORIGIN = DANDI_INSTANCE.api

// eslint-disable-next-line no-console
console.log(`[vite] proxying OSB -> ${OSB_WEB_ORIGIN}`)
console.log(`[vite] proxying DANDI -> ${DANDI_API_ORIGIN}`)

// IPv4 lookups and reused connections for every proxied call. macOS resolves `*.local` names
// (local minikube: `osb.local`) through multicast DNS first, and the IPv6 query only falls back
// to /etc/hosts after a 5 s timeout, which Node paid on each new upstream connection: every
// proxied request took 5 s or more (measured 30 Sep: 5018 ms default lookup vs 6 ms for IPv4).
const agentOptions = { keepAlive: true, family: 4 }
const upstreamAgent = OSB_SCHEME === 'https' ? new https.Agent(agentOptions) : new http.Agent(agentOptions)

export default defineConfig({
  // '/' deployed; '/<repo>/' for the GitHub Pages preview (VITE_BASE_PATH, set by `yarn build:pages`).
  base: env.VITE_BASE_PATH || '/',
  plugins: [react()],
  build: {
    sourcemap: true,
    outDir: 'dist',
    assetsDir: 'assets',
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    watch: {
      usePolling: true
    },
    proxy: {
      '/api-proxy': {
        target: OSB_WEB_ORIGIN,
        agent: upstreamAgent,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-proxy/, ''),
      },
      // EMBER-DANDI's REST API, same-origin as nginx serves it (default.conf).
      '^/ember-proxy/api/': {
        target: DANDI_API_ORIGIN,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ember-proxy/, ''),
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  }
})
