import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {SignJWT} from 'jose';
import admin from '../api/admin.js';
import auth from '../api/auth.js';
import cms from '../api/cms.js';
import newsletter from '../api/newsletter.js';
import site from '../api/site.js';
import {session} from '../lib/auth.js';
import {defaultContent, eachField, validateFields} from '../lib/content.js';
import {renderSite} from '../public/render.js';

delete process.env.BLOB_READ_WRITE_TOKEN;
const origin = 'http://127.0.0.1:3000';
Object.assign(process.env, {
  SITE_ORIGIN: origin,
  GOOGLE_CLIENT_ID: 'test-client',
  GOOGLE_CLIENT_SECRET: 'test-client-secret',
  AUTH_SECRET: 'test-only-key-this-value-is-deliberately-long-and-not-for-production',
  CMS_ALLOWED_EMAILS: 'editor-one@example.com,editor-two@example.com'
});
const request = (path, options) => new Request(origin + path, options);

const homepage = await site.fetch(request('/'));
assert.equal(homepage.status, 200);
const markup = await homepage.text();
assert.equal((markup.match(/data-photo data-caption/g) || []).length, 45);
assert.equal((markup.match(/data-video=/g) || []).length, 5);
assert.doesNotMatch(markup, /RRQlrgtBlIw/);
for (const [, asset] of markup.matchAll(/(?:src|href)="(\/(?:media|fonts)\/[^"]+)"/g)) {
  await access(new URL('../public' + asset, import.meta.url));
}

const fields = {};
eachField(defaultContent, (value, path) => { fields[path] = value; });
assert.deepEqual(validateFields(fields), defaultContent);
assert.throws(() => validateFields({...fields, 'footer.instagramUrl': 'javascript:alert(1)'}));
assert.throws(() => validateFields({...fields, 'contact.email': 'bad'}));
assert.throws(() => validateFields({...fields, 'videos.items.0.id': 'short'}));
assert.match(renderSite(validateFields({...fields, 'hero.headline': '<script>alert(1)</script>'})), /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
const preview = renderSite({...defaultContent, hero: {...defaultContent.hero, headline: '<script>Draft</script>'}}, {preview: true});
assert.match(preview, /&lt;script&gt;Draft&lt;\/script&gt;/);
assert.doesNotMatch(preview, /<script|<noscript/);
assert.match(preview, /data-extra hidden/);
assert.match(markup, /<script src="\/site.js"/);


const gate = await admin.fetch(request('/admin'));
assert.equal(gate.status, 200);
assert.match(await gate.text(), /Continue with Google/);
assert.equal((await cms.fetch(request('/api/cms?download=subscribers'))).status, 401);
assert.equal((await cms.fetch(request('/api/cms', {method: 'POST'}))).status, 401);
assert.equal((await newsletter.fetch(request('/api/newsletter', {method: 'POST', body: new URLSearchParams({email: 'person@example.com'})}))).status, 403);

const login = await auth.fetch(request('/api/auth?action=login'));
const google = new URL(login.headers.get('Location'));
assert.equal(google.origin, 'https://accounts.google.com');
assert.equal(google.searchParams.get('code_challenge_method'), 'S256');
assert.equal(google.searchParams.get('redirect_uri'), origin + '/api/auth');
assert.match(login.headers.get('Set-Cookie'), /HttpOnly; SameSite=Lax/);
const transaction = login.headers.get('Set-Cookie').split(';')[0];
const invalidCallback = await auth.fetch(request('/api/auth?code=test&state=invalid', {headers: {Cookie: transaction}}));
assert.equal(invalidCallback.headers.get('Location'), '/admin?status=signin');

async function signedRequest(email, verified) {
  const token = await new SignJWT({email, email_verified: verified})
    .setProtectedHeader({alg: 'HS256'})
    .setIssuer('deep-roots-strong-dance')
    .setAudience('drsd_session')
    .setIssuedAt()
    .setExpirationTime('1m')
    .sign(new TextEncoder().encode(process.env.AUTH_SECRET));
  return request('/admin', {headers: {Cookie: 'drsd_session=' + token}});
}
assert.equal(await session(await signedRequest('EDITOR-ONE@example.com', true)), 'editor-one@example.com');
assert.equal(await session(await signedRequest('editor-two@example.com', true)), 'editor-two@example.com');
assert.equal(await session(await signedRequest('someone-else@example.com', true)), null);
assert.equal(await session(await signedRequest('editor-one@example.com', false)), null);
console.log('Site content, source assets, editor fields, and authentication checks passed.');
