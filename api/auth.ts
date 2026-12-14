import { handleAuth } from './_handlers.js';

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const out = await handleAuth({
    method: req.method || 'GET',
    query: (req.query || {}) as Record<string, string>,
    body: req.body,
    headers: req.headers,
  });
  if (out.headers) {
    for (const [k, v] of Object.entries(out.headers)) {
      res.setHeader(k, v);
    }
  }
  res.status(out.status).json(out.data);
}
