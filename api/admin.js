import {authConfigured, session} from '../lib/auth.js';
import {eachField, readContent, storageConfigured} from '../lib/content.js';
import {html, json} from '../lib/http.js';
import {escape, layout} from '../public/render.js';

const sections = {
  site: 'Site identity & SEO', navigation: 'Navigation', hero: 'Homepage banner',
  about: 'Biography', offerings: 'Offerings & rates', videos: 'Video library',
  quote: 'Quote', gallery: 'Photo gallery', contact: 'Contact & booking',
  newsletter: 'Class updates form', footer: 'Footer & social links', controls: 'Accessibility labels'
};
const loginMessages = {
  signin: 'Google sign-in could not be completed. Please try again.',
  denied: 'This Google account does not have editor access.',
  setup: 'Google sign-in is unavailable.'
};
const fieldLabels = {
  'site.brand': 'Brand accessibility label',
  'site.title': 'Browser and search title',
  'site.description': 'Search and social description',
  'site.brandFirstLine': 'Wordmark first line',
  'site.brandSecondLine': 'Wordmark second line',
  'hero.accent': 'Headline italic line',
  'hero.headline': 'Headline first line',
  'quote.accent': 'Italic line',
  'newsletter.consent': 'Email consent text'
};
const humanize = name => name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, letter => letter.toUpperCase());
const words = value => escape(value).replaceAll('\n', '&#10;');

function formFields(content) {
  const groups = new Map(Object.keys(sections).map(section => [section, []]));
  eachField(content, (value, path) => {
    const [section, ...parts] = path.split('.');
    const shortLabel = parts.map(part => /^\d+$/.test(part) ? String(Number(part) + 1) : humanize(part)).join(' · ');
    const label = escape(fieldLabels[path] || shortLabel);
    const type = path.endsWith('Url') ? 'url' : path === 'contact.email' ? 'email' : 'text';
    const common = `id="${path}" name="${path}" required maxlength="2400"`;
    const control = value.length >= 95 || value.includes('\n')
      ? `<textarea ${common} rows="3">${words(value)}</textarea>`
      : `<input ${common} type="${type}" value="${escape(value)}">`;
    groups.get(section).push(`<div class="editor-field"><label for="${path}">${label}</label>${control}</div>`);
  });
  return Object.entries(sections).map(([key, title]) => `<details class="editor-section" data-section="${key}" ${key === 'hero' ? 'open' : ''}><summary>${title}</summary><div class="editor-fields">${groups.get(key).join('')}</div></details>`).join('');
}

function adminPage(body, status = 200) {
  return html(layout({admin: true, title: 'Content editor | Deep Roots Strong Dance', description: '', body}), {status, admin: true});
}

export default {
  async fetch(request) {
    if (request.method !== 'GET') return json({error: 'Method not allowed.'}, 405);
    const email = await session(request);
    if (!email) {
      const status = new URL(request.url).searchParams.get('status');
      const configured = authConfigured();
      const message = Object.hasOwn(loginMessages, status) ? loginMessages[status] : '';
      return adminPage(`<main class="admin-login"><a class="back-link" href="/">← View website</a><div class="admin-panel"><h1>Content editor</h1><p>Sign in with an authorized Google account to edit the Deep Roots Strong Dance website.</p>${message ? `<p class="admin-message" role="alert">${message}</p>` : ''}
      ${configured ? '<a class="button solid-button" href="/api/auth?action=login">Continue with Google</a>' : '<p class="admin-message">Google sign-in is currently unavailable.</p>'}</div></main>`);
    }

    if (!storageConfigured()) return adminPage('<main class="admin-login"><div class="admin-panel"><h1>Content editor</h1><p>Content storage is currently unavailable.</p><a class="back-link" href="/">← View website</a></div></main>', 503);
    let published;
    try {
      published = await readContent();
    } catch (error) {
      console.error('Could not open content editor:', error.name);
      return adminPage('<main class="admin-login"><div class="admin-panel"><h1>Content editor</h1><p>Published content could not be loaded. Please refresh to try again.</p></div></main>', 503);
    }

    return adminPage(`<header class="editor-header"><div class="admin-wrap"><a class="back-link" href="/" target="_blank" rel="noopener">View website ↗</a><form action="/api/auth?action=logout" method="post"><button class="sign-out" type="submit">Sign out</button></form></div></header>
    <main class="admin-wrap editor-main"><h1>Content editor</h1><p>Signed in as ${escape(email)}</p><p>Edits appear in the preview as you type. Publish when you’re ready to update the live site.</p>
    <a class="text-link" href="/api/cms?download=subscribers">Download newsletter subscribers</a>
    <div class="editor-workspace">
    <form id="editor" data-revision="${escape(published.revision || '')}">
      <div class="publish-bar"><p role="status" id="publish-status" aria-live="polite">Ready to edit.</p><div class="publish-actions"><button class="button preview-button" id="show-preview" type="button" aria-controls="live-preview" aria-expanded="false" hidden>Show preview</button><button class="button solid-button" type="submit" disabled>Publish changes</button></div></div>
      ${formFields(published.content)}
    </form>
    <aside class="preview-panel" id="live-preview" aria-labelledby="preview-title" hidden>
      <div class="preview-toolbar">
        <h2 id="preview-title">Live preview</h2>
        <div class="preview-modes" role="group" aria-label="Preview screen size">
          <button type="button" data-preview-width="desktop" aria-pressed="true">Desktop</button>
          <button type="button" data-preview-width="mobile" aria-pressed="false">Mobile</button>
        </div>
        <button class="preview-close" type="button" aria-label="Hide preview">Hide</button>
      </div>
      <div class="preview-viewport"><iframe title="Website draft preview" sandbox="allow-same-origin"></iframe></div>
    </aside>
    </div><script src="/admin.js" type="module"></script></main>`);
  }
};
