import {authConfigured, clearSession, clearTransaction, finishLogin, startLogin} from '../lib/auth.js';
import {expectedOrigin, isSameOrigin, json, redirect} from '../lib/http.js';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const action = url.searchParams.get('action');
    if (action === 'logout') {
      if (request.method !== 'POST' || !isSameOrigin(request)) return json({error: 'Request rejected.'}, 403);
      return redirect('/admin', [clearSession(request), clearTransaction(request)]);
    }
    if (request.method !== 'GET') return json({error: 'Method not allowed.'}, 405);
    if (!authConfigured()) return redirect('/admin?status=setup');
    if (action === 'login') {
      if (url.origin !== expectedOrigin(request)) return redirect(`${expectedOrigin(request)}/admin`);
      const {location, cookie} = await startLogin(request);
      return redirect(location, [cookie]);
    }
    const cleared = clearTransaction(request);
    try {
      const {status, cookie} = await finishLogin(request, url.searchParams);
      return cookie ? redirect('/admin', [cleared, cookie]) : redirect(`/admin?status=${status}`, [cleared]);
    } catch (error) {
      console.warn('Google sign-in failed:', error.name);
      return redirect('/admin?status=signin', [cleared]);
    }
  }
};
