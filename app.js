
// FREE version: Cloudflare Worker using Cloudflare Workers AI (no API key needed).
// Setup in the Worker: Settings > Bindings > Add > Workers AI, variable name: AI
// Settings > Variables: ALLOWED_ORIGIN = https://shaban30.github.io
// Optional: MODEL = a model that is available on the Workers Free plan
//           (default @cf/meta/llama-3.1-8b-instruct)
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim());
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Vary': 'Origin'
    };
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST' || !allowed.includes(origin)) return json({ error: 'forbidden' }, 403);
    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad request' }, 400); }
    let messages = (body.messages || []).slice(-10).map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || '').slice(0, 1500)
    }));
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length) return json({ error: 'no message' }, 400);
    const system = String(body.system || '').slice(0, 4000);
    try {
      const out = await env.AI.run(env.MODEL || '@cf/meta/llama-3.1-8b-instruct', {
        messages: [{ role: 'system', content: system }, ...messages],
        max_tokens: 400
      });
      return json({ text: (out.response || '').trim() || 'Sorry, I could not answer that.' });
    } catch (e) {
      return json({ error: 'ai unavailable' }, 502);
    }
  }
};
