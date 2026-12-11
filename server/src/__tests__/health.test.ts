import http from 'node:http';
import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '@ludo/shared';
import { createApp } from '../app.js';

describe('server Phase 0 healthcheck', () => {
  it('returns status ok and shared engineVersion on GET /api/health', async () => {
    const app = createApp({ clientUrl: 'http://localhost:5173' });
    const server = http.createServer(app);

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });

    try {
      const address = server.address();
      if (!address || typeof address === 'string') {
        throw new Error('Unexpected server address');
      }

      const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
      expect(response.status).toBe(200);

      const body = (await response.json()) as {
        status: string;
        service: string;
        engineVersion: string;
      };
      expect(body.status).toBe('ok');
      expect(body.service).toBe('ludo-server');
      expect(body.engineVersion).toBe(ENGINE_VERSION);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
