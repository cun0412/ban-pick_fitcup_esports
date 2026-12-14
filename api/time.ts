import { handleTime } from './_handlers.js';

export default async function handler(_req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const out = await handleTime();
  res.status(out.status).json(out.data);
}
