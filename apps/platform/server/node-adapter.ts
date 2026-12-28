import type { IncomingMessage, ServerResponse } from 'node:http'
/** Adapta un manejador web estándar (Request → Response) al servidor HTTP de Node, con streaming. */
export const toNode = (h: (r: Request) => Promise<Response>) => async (req: IncomingMessage, res: ServerResponse) => {
  const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer)
  const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
  const r = await h(new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, { method: req.method, headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks) }))
  res.writeHead(r.status, Object.fromEntries(r.headers))
  if (r.body) { const reader = r.body.getReader(); res.on('close', () => { if (!res.writableFinished) void reader.cancel().catch(() => undefined) }); for (;;) { const { done, value } = await reader.read(); if (done) break; res.write(value) } }
  res.end()
}
