/**
 * Whether a state-changing request came from this app's own pages. Browsers
 * send Origin on every POST, so a missing one is never this app's form.
 */
export function isSameOrigin(request: Request): boolean {
  // Next can normalize a loopback request URL to localhost even when the
  // Android WebView sent the request to 127.0.0.1. Check the received host.
  const hosts = [
    request.headers.get('host'),
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim(),
  ].filter(Boolean);
  const url = new URL(request.url);
  const allowedHosts = hosts.length ? hosts : [url.host];
  const protocol = request.headers.get('x-forwarded-proto') ?? url.protocol.slice(0, -1);
  try {
    const source = new URL(request.headers.get('origin') ?? '');
    return source.protocol === `${protocol}:` && allowedHosts.includes(source.host);
  } catch {
    // A null or malformed Origin must not authorize a change.
    return false;
  }
}
