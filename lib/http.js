export const privateHeaders = {'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow'};

export function json(body, status = 200) {
  return Response.json(body, {status, headers: privateHeaders});
}

export function html(body, {status = 200, admin = false, cache = 'no-store'} = {}) {
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': cache,
    'Content-Security-Policy': `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; connect-src 'self'; frame-src ${admin ? "'self'" : 'https://www.youtube-nocookie.com'}; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`,
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff'
  };
  if (admin) Object.assign(headers, privateHeaders);
  return new Response(body, {status, headers});
}

export function redirect(location, cookies = []) {
  const headers = new Headers({...privateHeaders, Location: location, 'Referrer-Policy': 'no-referrer'});
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, {status: 303, headers});
}

export function expectedOrigin(request) {
  return process.env.SITE_ORIGIN || new URL(request.url).origin;
}

export function isSameOrigin(request) {
  return request.headers.get('Origin') === expectedOrigin(request);
}

export async function boundedText(request, maxBytes) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  while (true) {
    const {done, value} = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, {stream: true});
  }
}
