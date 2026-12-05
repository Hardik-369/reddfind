import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server.ts';

type VercelLikeRequest = IncomingMessage & {
  url?: string;
  body?: unknown;
  _body?: boolean;
};

let appPromise: ReturnType<typeof createApp> | null = null;

export default async function handler(req: VercelLikeRequest, res: ServerResponse) {
  if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath) {
      parsed.searchParams.delete('__path');
      const remainingQuery = parsed.searchParams.toString();
      const safePath = rewrittenPath.startsWith('/') ? rewrittenPath : `/${rewrittenPath}`;
      req.url = remainingQuery ? `${safePath}?${remainingQuery}` : safePath;
    }
  }

  if (req.body !== undefined && typeof req.body === 'object' && req.body !== null) {
    req._body = true;
  }

  if (!appPromise) {
    appPromise = createApp();
  }
  const app = await appPromise;

  await new Promise<void>((resolve) => {
    res.once('finish', resolve);
    res.once('close', resolve);
    app(req as never, res as never);
  });
}
