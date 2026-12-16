import {createHash, randomBytes} from 'node:crypto';
import {createRemoteJWKSet, jwtVerify, SignJWT} from 'jose';
import {expectedOrigin} from './http.js';

const transactionCookie = 'drsd_oauth';
const sessionCookie = 'drsd_session';
const transactionLifetime = 600;
const sessionLifetime = 60 * 60 * 8;
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export function authConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET &&
    process.env.AUTH_SECRET?.length >= 32 && allowedEmails().size);
}

function allowedEmails() {
  return new Set((process.env.CMS_ALLOWED_EMAILS || '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean));
}

function secret() {
  return new TextEncoder().encode(process.env.AUTH_SECRET);
}

function matchedEmail(payload) {
  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  return payload.email_verified === true && allowedEmails().has(email) ? email : null;
}

function setCookie(request, name, value, maxAge) {
  const secure = expectedOrigin(request).startsWith('https://') ? '; Secure' : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function readCookie(request, name) {
  if (!authConfigured()) return null;
  const entry = (request.headers.get('Cookie') || '').split(';').map(item => item.trim()).find(item => item.startsWith(`${name}=`));
  if (!entry) return null;
  try {
    const {payload} = await jwtVerify(entry.slice(name.length + 1), secret(), {
      issuer: 'deep-roots-strong-dance', audience: name, algorithms: ['HS256'], requiredClaims: ['iat', 'exp']
    });
    return payload;
  } catch {
    return null;
  }
}

function signedCookie(name, value, lifetime) {
  return new SignJWT(value)
    .setProtectedHeader({alg: 'HS256'})
    .setIssuedAt()
    .setIssuer('deep-roots-strong-dance')
    .setAudience(name)
    .setExpirationTime(`${lifetime}s`)
    .sign(secret());
}

export async function session(request) {
  const payload = await readCookie(request, sessionCookie);
  return payload && matchedEmail(payload);
}

export async function startLogin(request) {
  const [state, nonce, verifier] = Array.from({length: 3}, () => randomBytes(32).toString('base64url'));
  const transaction = await signedCookie(transactionCookie, {state, nonce, verifier}, transactionLifetime);
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${expectedOrigin(request)}/api/auth`,
    response_type: 'code',
    scope: 'openid email',
    prompt: 'select_account',
    state, nonce,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256'
  });
  return {
    location: `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
    cookie: setCookie(request, transactionCookie, transaction, transactionLifetime)
  };
}

export async function finishLogin(request, params) {
  const transaction = await readCookie(request, transactionCookie);
  if (!transaction || params.get('state') !== transaction.state || !params.get('code')) return {status: 'signin'};
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${expectedOrigin(request)}/api/auth`,
      grant_type: 'authorization_code',
      code: params.get('code'),
      code_verifier: transaction.verifier
    }),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return {status: 'signin'};
  const {id_token: token} = await response.json();
  const {payload} = await jwtVerify(token, googleKeys, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: process.env.GOOGLE_CLIENT_ID,
    algorithms: ['RS256'],
    requiredClaims: ['sub', 'iat', 'exp', 'nonce']
  });
  if (payload.nonce !== transaction.nonce || (payload.azp && payload.azp !== process.env.GOOGLE_CLIENT_ID)) {
    return {status: 'signin'};
  }
  const email = matchedEmail(payload);
  if (!email) return {status: 'denied'};
  const signed = await signedCookie(sessionCookie, {sub: payload.sub, email, email_verified: true}, sessionLifetime);
  return {cookie: setCookie(request, sessionCookie, signed, sessionLifetime)};
}

export function clearSession(request) {
  return setCookie(request, sessionCookie, '', 0);
}

export function clearTransaction(request) {
  return setCookie(request, transactionCookie, '', 0);
}
