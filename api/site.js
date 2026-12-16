import {defaultContent, readContent} from '../lib/content.js';
import {html, json} from '../lib/http.js';
import {renderSite} from '../public/render.js';

export default {
  async fetch(request) {
    if (!['GET', 'HEAD'].includes(request.method)) return json({error: 'Method not allowed.'}, 405);
    try {
      const {content} = await readContent();
      return html(request.method === 'HEAD' ? null : renderSite(content));
    } catch (error) {
      console.error('Could not load published content:', error.message);
      return html(request.method === 'HEAD' ? null : renderSite(defaultContent));
    }
  }
};
