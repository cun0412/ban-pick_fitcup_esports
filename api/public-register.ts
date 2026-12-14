import { handlePublicRegister } from './_handlers.js';

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const out = await handlePublicRegister({
    method: req.method || 'GET',
    query: (req.query || {}) as Record<string, string>,
    body: req.body,
    headers: req.headers,
  });
  res.status(out.status).json(out.data);
}
