export const apiUrl = (action, params) => `/api/${action}` + (params ? '?' + new URLSearchParams(params) : '');

import { DEMO_CERTS, DEMO_SITE } from './demoData';
const TYPES = {
  completion: ['Certificate of Completion', 'has successfully completed'],
  internship: ['Certificate of Internship', 'has successfully completed an internship in'],
  training: ['Certificate of Training', 'has successfully completed training in'],
  participation: ['Certificate of Participation', 'has participated in'],
  appreciation: ['Certificate of Appreciation', 'is recognised for outstanding contribution to']
};

// Demo mode (Netlify): no server, answers come from demoData.js
async function demoApi(action, params) {
  if (action === 'me') return { site: { ...DEMO_SITE, base_url: window.location.origin, types: TYPES }, admin: false, locked: true };
  if (action === 'cert') {
    const c = DEMO_CERTS.find(x => x.id === String(params?.id || '').toUpperCase());
    if (!c) throw new Error('Certificate not found');
    return { cert: c };
  }
  throw new Error('Not available in the demo');
}

export async function api(action, { params, body } = {}) {
  if (import.meta.env.VITE_DEMO) return demoApi(action, params);
  // X-Requested-With stops other websites from sending requests with your login.
  const opts = { credentials: 'same-origin', headers: { 'X-Requested-With': 'madcert' } };
  if (body !== undefined) {
    opts.method = 'POST';
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(apiUrl(action, params), opts);
  const data = await res.json().catch(() => ({ error: 'Server error. Check that the Node server is running.' }));
  if (!res.ok || data.error) throw new Error(data.error || 'Request failed');
  return data;
}
