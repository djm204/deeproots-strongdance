import {defaultContent, readContent, storageConfigured, subscribe, validEmail} from '../lib/content.js';
import {boundedText, html, isSameOrigin, json} from '../lib/http.js';
import {escape, layout} from '../public/render.js';

async function result(request, status) {
  if (request.headers.get('Accept')?.includes('application/json')) return json({success: status === 200}, status);
  const {content} = await readContent().catch(() => ({content: defaultContent}));
  const title = content.newsletter.title;
  const message = status === 200 ? content.newsletter.success : content.newsletter.error;
  const body = `<main class="wrap section-padding"><h1>${escape(title)}</h1><p>${escape(message)}</p><a class="text-link" href="/#newsletter">${escape(content.newsletter.submit)}</a></main>`;
  return html(layout({title, body, description: ''}), {status});
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({error: 'Method not allowed.'}, 405);
    if (!isSameOrigin(request) || !request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) {
      return json({error: 'Request rejected.'}, 403);
    }
    const body = await boundedText(request, 2048);
    if (body === null) return result(request, 413);
    const fields = new URLSearchParams(body);
    if (fields.get('website')) return result(request, 200);
    const email = fields.get('email')?.trim();
    if (!validEmail(email)) return result(request, 400);
    if (!storageConfigured()) return result(request, 503);
    try {
      await subscribe(email);
      return result(request, 200);
    } catch (error) {
      console.error('Could not store newsletter signup:', error.name);
      return result(request, 503);
    }
  }
};
