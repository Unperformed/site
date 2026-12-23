// ClipForge production backend (Cloudflare Worker).
// The TikTok client secret lives only in Worker secrets (wrangler secret put
// TIKTOK_CLIENT_SECRET) and never reaches the browser. The static web app
// (app.html) calls these endpoints in the hosted build; the self-hosted /
// app-review build performs the same calls from the operator's browser tab
// with credentials the operator enters locally.
//
// Endpoints:
//   POST /api/token    { code, redirect_uri }        -> TikTok token response
//   POST /api/refresh  { refresh_token }             -> TikTok token response
//   GET  /api/profile  Authorization: Bearer <token> -> /v2/user/info/
//   POST /api/upload/init   Bearer + {video_size,chunk_size,total_chunk_count}
//   POST /api/upload/status Bearer + {publish_id}
//
// Deploy: wrangler deploy, then set secrets TIKTOK_CLIENT_KEY /
// TIKTOK_CLIENT_SECRET and var ALLOWED_ORIGIN=https://unperformed.github.io

const API = 'https://open.tiktokapis.com';

function cors(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || 'https://unperformed.github.io',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
  };
}
function json(env, obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors(env) },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(env) });
    const auth = request.headers.get('Authorization') || '';

    try {
      if (url.pathname === '/api/token' && request.method === 'POST') {
        const { code, redirect_uri } = await request.json();
        const body = new URLSearchParams({
          client_key: env.TIKTOK_CLIENT_KEY,
          client_secret: env.TIKTOK_CLIENT_SECRET,
          code,
          grant_type: 'authorization_code',
          redirect_uri,
        });
        const r = await fetch(API + '/v2/oauth/token/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
        });
        return json(env, await r.json(), r.status);
      }

      if (url.pathname === '/api/refresh' && request.method === 'POST') {
        const { refresh_token } = await request.json();
        const body = new URLSearchParams({
          client_key: env.TIKTOK_CLIENT_KEY,
          client_secret: env.TIKTOK_CLIENT_SECRET,
          grant_type: 'refresh_token',
          refresh_token,
        });
        const r = await fetch(API + '/v2/oauth/token/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
        });
        return json(env, await r.json(), r.status);
      }

      if (url.pathname === '/api/profile' && request.method === 'GET') {
        const r = await fetch(
          API + '/v2/user/info/?fields=open_id,union_id,avatar_url,display_name',
          { headers: { Authorization: auth } }
        );
        return json(env, await r.json(), r.status);
      }

      if (url.pathname === '/api/upload/init' && request.method === 'POST') {
        const { video_size, chunk_size, total_chunk_count } = await request.json();
        const r = await fetch(API + '/v2/post/publish/inbox/video/init/', {
          method: 'POST',
          headers: { Authorization: auth, 'Content-Type': 'application/json; charset=UTF-8' },
          body: JSON.stringify({
            source_info: { source: 'FILE_UPLOAD', video_size, chunk_size, total_chunk_count },
          }),
        });
        return json(env, await r.json(), r.status);
      }

      if (url.pathname === '/api/upload/status' && request.method === 'POST') {
        const { publish_id } = await request.json();
        const r = await fetch(API + '/v2/post/publish/status/fetch/', {
          method: 'POST',
          headers: { Authorization: auth, 'Content-Type': 'application/json; charset=UTF-8' },
          body: JSON.stringify({ publish_id }),
        });
        return json(env, await r.json(), r.status);
      }

      return json(env, { error: 'not_found' }, 404);
    } catch (e) {
      return json(env, { error: 'backend_error', message: String(e) }, 500);
    }
  },
};
