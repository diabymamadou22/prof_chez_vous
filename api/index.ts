import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApp } from '../server.ts';

let appPromise: Promise<Express> | null = null;

function getApp(): Promise<Express> {
  if (!appPromise) {
    appPromise = createApp({ withFrontend: false });
  }
  return appPromise;
}

type VercelLikeRequest = IncomingMessage & {
  body?: unknown;
  _body?: boolean;
};

export default async function handler(
  req: VercelLikeRequest,
  res: ServerResponse
): Promise<void> {
  // If Vercel runtime pre-parsed req.body, mark _body so express.json() skips re-reading stream
  if (req.body !== undefined && !req._body) {
    req._body = true;
  }

  const app = await getApp();
  app(req as Parameters<Express>[0], res as Parameters<Express>[1]);
}
