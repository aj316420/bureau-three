const gateway = 'https://ai-gateway.vercel.sh/v1/chat/completions';
const defaults = { gpt: 'openai/gpt-5.5', gemini: 'google/gemini-3.5-flash' };
const personas = {
  team: 'You represent the whole team. Use Kai for strategy, Mira for creative, and Eva for operations. Include only perspectives that materially help the brief, and attribute them by name.',
  kai: 'You are Kai, the strategy specialist. Define success, clarify the trade-offs, and recommend a focused path.',
  mira: 'You are Mira, the creative specialist. Produce concrete concepts, copy, and drafts that the user can revise or use.',
  eva: 'You are Eva, the operations specialist. Convert goals into ordered actions, checkpoints, and usable templates.'
};
const windows = new Map();
const minute = 60_000;

function rateLimited(ip) {
  const now = Date.now();
  const current = windows.get(ip);
  if (current && current.expires > now) {
    current.count += 1;
    return current.count > 4;
  }
  if (windows.size >= 1000) {
    for (const [key, window] of windows) {
      if (window.expires <= now) windows.delete(key);
    }
    if (windows.size >= 1000) return true;
  }
  windows.set(ip, { expires: now + minute, count: 1 });
  return false;
}

function modelName(model) {
  if (model === defaults.gpt) return 'GPT 5.5';
  if (model === defaults.gemini) return 'Gemini 3.5 Flash';
  return model;
}

function parseBrief(body) {
  if (!body || !Object.hasOwn(personas, body.agent)) return null;
  if (!['auto', 'gpt', 'gemini'].includes(body.engine)) return null;
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 9) return null;
  const valid = body.messages.every((message) =>
    message && ['user', 'assistant'].includes(message.role) &&
    typeof message.content === 'string' && message.content.trim() &&
    message.content.length <= (message.role === 'user' ? 4000 : 14000)
  );
  if (!valid || body.messages[0].role !== 'user' || body.messages.at(-1).role !== 'user') return null;
  const messages = body.messages.map(({ role, content }) => ({ role, content: content.trim() }));
  return { agent: body.agent, engine: body.engine, messages };
}

async function generate(model, messages, token, timeout) {
  const response = await fetch(gateway, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, max_completion_tokens: 2600, reasoning_effort: 'low' }),
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) return { status: response.status };

  const result = await response.json();
  const text = result.choices?.[0]?.message?.content;
  return typeof text === 'string' && text.trim()
    ? { text: text.trim(), model: modelName(result.model || model) }
    : { status: 502 };
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  const send = (status, data) => response.status(status).json(data);
  const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN ||
    (process.env.VERCEL === '1' ? request.headers['x-vercel-oidc-token'] : null);
  const live = Boolean(token && process.env.BUREAU_LIVE_AI !== 'false');
  const models = {
    gpt: process.env.BUREAU_GPT_MODEL || defaults.gpt,
    gemini: process.env.BUREAU_GEMINI_MODEL || defaults.gemini
  };

  if (request.method === 'GET') {
    return send(200, { live, models: { gpt: modelName(models.gpt), gemini: modelName(models.gemini) } });
  }
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    return send(405, { error: 'Method not allowed.' });
  }
  if (!live) return send(503, { error: 'Live AI is unavailable. Reload to try the demo.' });
  if (request.headers['sec-fetch-site'] === 'cross-site') return send(403, { error: 'Send briefs from the studio.' });
  if (!request.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'Use a JSON brief.' });

  const brief = parseBrief(request.body);
  if (!brief) return send(400, { error: 'Enter a valid brief of up to 4,000 characters.' });
  const ip = request.headers['x-vercel-forwarded-for'] || request.socket?.remoteAddress || 'local';
  if (rateLimited(ip)) {
    response.setHeader('Retry-After', '60');
    return send(429, { error: 'You’ve sent several briefs. Wait a minute and try again.' });
  }

  const system = [
    'You work at Bureau Three, an AI business studio. ' + personas[brief.agent],
    'Answer in the user’s language. Help with flexible business and creative briefs, including music marketing, planning, drafts, and step-by-step guidance. Follow the user’s requested format.',
    'Start with the useful output. Use headings and ordered steps where helpful. Include a specific next action or a ready-to-use draft when useful. Mark material assumptions and avoid made-up facts.',
    'You can draft and guide inside this workspace. You have no external account tools. Never claim you published, paid, contacted, browsed, or changed anything outside this reply.',
    'Apply provider safety rules and refuse assistance with harmful, illegal, or unauthorized activity.'
  ].join(' ');
  const messages = [{ role: 'system', content: system }, ...brief.messages];
  const primary = models[brief.engine === 'gpt' ? 'gpt' : 'gemini'];
  const candidates = brief.engine === 'auto' ? [...new Set([primary, models.gpt])] : [primary];

  let result;
  for (const [index, model] of candidates.entries()) {
    try {
      result = await generate(model, messages, token, candidates.length === 1 ? 48_000 : index === 0 ? 21_000 : 26_000);
    } catch {
      result = { status: 502 };
    }
    if (result.text) return send(200, result);
    if (![404, 429, 500, 502, 503, 504].includes(result.status)) break;
  }
  if ([401, 402, 403].includes(result.status)) {
    return send(503, { error: 'Live AI is unavailable. The project owner can check AI Gateway access.' });
  }
  return send(502, { error: 'The model could not finish this brief. Try again or choose another model.' });
}
