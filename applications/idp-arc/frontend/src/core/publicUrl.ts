/**
 * The URL of a file in public/ (`/logo.png` or `logo.png`), under the app's base URL, so it still
 * resolves when the app is served from a sub-path (the GitHub Pages preview: `/<repo>/`).
 * Absolute URLs (`https://…`, `data:…`) are returned as they are.
 */
export function publicUrl(path: string, baseUrl: string = import.meta.env.BASE_URL): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return path
  return `${baseUrl.replace(/\/?$/, '/')}${path.replace(/^\//, '')}`
}
