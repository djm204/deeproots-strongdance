import {session} from '../lib/auth.js';
import {ContentConflict, storageConfigured, subscriberExport, validateFields, writeContent} from '../lib/content.js';
import {boundedText, isSameOrigin, json, privateHeaders} from '../lib/http.js';

export default {
  async fetch(request) {
    if (!await session(request)) return json({error: 'Please sign in with an authorized Google account.'}, 401);
    if (!storageConfigured()) return json({error: 'Content storage is unavailable.'}, 503);
    const url = new URL(request.url);
    if (request.method === 'GET' && url.searchParams.get('download') === 'subscribers') {
      return new Response(subscriberExport(), {headers: {
        ...privateHeaders,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="deep-roots-subscribers.csv"'
      }});
    }
    if (request.method !== 'POST') return json({error: 'Method not allowed.'}, 405);
    if (!isSameOrigin(request) || !request.headers.get('Content-Type')?.startsWith('application/json')) {
      return json({error: 'Request rejected.'}, 403);
    }

    let content;
    let revision;
    try {
      const body = await boundedText(request, 160_000);
      if (body === null) return json({error: 'The content is too large.'}, 413);
      const payload = JSON.parse(body);
      revision = payload.revision;
      if (typeof revision !== 'string' || revision.length > 150 || (revision && !/^(?:W\/)?"[^"\r\n]+"$/.test(revision))) {
        throw new Error('Reload the editor and try again.');
      }
      content = validateFields(payload.fields);
    } catch (error) {
      return json({error: error instanceof SyntaxError ? 'Invalid form data.' : error.message}, 400);
    }
    try {
      const published = await writeContent(content, revision);
      return json({revision: published.etag});
    } catch (error) {
      if (error instanceof ContentConflict) return json({error: error.message}, 409);
      console.error('Could not publish content:', error.name);
      return json({error: 'Publishing is temporarily unavailable. Your edits are still in the form.'}, 503);
    }
  }
};
