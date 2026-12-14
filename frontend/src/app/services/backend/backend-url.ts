// The real game points to its original API. The dedicated test origin uses a loopback-only API.
export function backendBaseUrl(): string {
  return typeof location !== 'undefined' && ['http://127.0.0.1:4201', 'http://localhost:4201'].includes(location.origin)
    ? 'http://127.0.0.1:3000' : 'http://localhost:3000';
}
