import { AddressInfo } from 'node:net';
import { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createApp } from '../app.js';

export interface TestResponse {
  status: number;
  body: unknown;
}

export interface TestServer {
  baseUrl: string;
  get: (path: string, token?: string) => Promise<TestResponse>;
  post: (path: string, body?: unknown, token?: string) => Promise<TestResponse>;
  put: (path: string, body?: unknown, token?: string) => Promise<TestResponse>;
  del: (path: string, token?: string) => Promise<TestResponse>;
  signUp: (email?: string) => Promise<string>;
  close: () => Promise<void>;
}

const TEST_PASSWORD = 'test-password-123';

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const buildHeaders = (hasBody: boolean, token?: string): Record<string, string> => ({
  ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

const listenOnRandomPort = (): Promise<Server> =>
  new Promise((resolve) => {
    const server = createApp().listen(0, '127.0.0.1', () => resolve(server));
  });

/** Rate limits would block repeated sign-ups inside one test file; clear them when the module exists (fix-001). */
const clearRateLimits = async (): Promise<void> => {
  try {
    const rateLimitModulePath = '../middleware/rate-limit.middleware.js';
    const limiter = (await import(rateLimitModulePath)) as { resetRateLimitsForTests?: () => void };
    limiter.resetRateLimitsForTests?.();
  } catch {
    // fix-001 not applied yet: nothing to reset.
  }
};

export const startTestServer = async (): Promise<TestServer> => {
  const server = await listenOnRandomPort();
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const send = async (method: string, path: string, body?: unknown, token?: string): Promise<TestResponse> => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: buildHeaders(body !== undefined, token),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await parseBody(response) };
  };

  const signUp = async (email = `user-${randomUUID()}@example.com`): Promise<string> => {
    await clearRateLimits();
    const response = await send('POST', '/api/auth/register', { email, password: TEST_PASSWORD });
    await clearRateLimits();
    if (response.status !== 201) throw new Error(`signUp failed with status ${response.status}`);
    return (response.body as { token: string }).token;
  };

  return {
    baseUrl,
    get: (path, token) => send('GET', path, undefined, token),
    post: (path, body, token) => send('POST', path, body, token),
    put: (path, body, token) => send('PUT', path, body, token),
    del: (path, token) => send('DELETE', path, undefined, token),
    signUp,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections?.();
      }),
  };
};

