/**
 * The desktop app as a browser on its machine meets it, for the rules that
 * carry a secret manager's value: a built server behind a relay on loopback that
 * answers the one question a server does not, what an entry's value is. Every
 * other frame goes through as it is.
 */

import { createServer, request, type Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import type { WebSocket as Socket, WebSocketServer as SocketServer } from 'ws';

const { WebSocket, WebSocketServer } = createRequire(
  path.resolve(__dirname, '../../../../../packages/oracle-host-node/package.json'),
)('ws') as { WebSocket: typeof Socket; WebSocketServer: typeof SocketServer };

const DESKTOP_APP_PORT = 8137;
const RESOLVE = 'oh.secretManager.resolveBatch';

export interface DesktopSecrets {
  /** What a browser on this machine joins: the desktop app's own address. */
  readonly url: string;
  /** Takes that address to this relay, in the browser under test alone: a desktop
   *  app that runs on the machine is not spoken to. */
  readonly resolverRule: string;
  stop(): void;
}

/** `values`: an entry's value, by its name in the vault. */
export async function startDesktopSecrets(
  serverPort: number,
  values: Readonly<Record<string, string>>,
): Promise<DesktopSecrets> {
  const http: Server = createServer((asked, answer) => {
    const { method, headers, url } = asked;
    const on = request({ host: '127.0.0.1', port: serverPort, path: url, method, headers }, (got) => {
      answer.writeHead(got.statusCode ?? 502, got.headers);
      got.pipe(answer);
    });
    on.on('error', () => answer.destroy());
    asked.pipe(on);
  });
  const sockets = new WebSocketServer({ server: http });
  sockets.on('connection', (browser, { headers: { origin } }) => {
    const server = new WebSocket(`ws://127.0.0.1:${serverPort}`, origin ? { origin } : {});
    const early: string[] = [];
    server.on('open', () => {
      for (const frame of early.splice(0)) server.send(frame);
    });
    browser.on('message', (data) => {
      const frame = String(data);
      const { type, entries } = JSON.parse(frame) as { type?: string; entries?: { name: string }[] };
      if (type === RESOLVE) {
        const results = Object.fromEntries(
          (entries ?? []).map(({ name }) => [name, { ok: true, value: values[name] ?? '' }]),
        );
        browser.send(JSON.stringify({ type: `${RESOLVE}:response`, payload: { results } }));
      } else if (server.readyState === WebSocket.OPEN) server.send(frame);
      else early.push(frame);
    });
    server.on('message', (data) => browser.send(String(data)));
    server.on('close', () => browser.close());
    browser.on('close', () => server.close());
    server.on('error', () => browser.close());
  });
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
  return {
    url: `ws://localhost:${DESKTOP_APP_PORT}`,
    resolverRule: `MAP localhost:${DESKTOP_APP_PORT} 127.0.0.1:${(http.address() as AddressInfo).port}`,
    stop() {
      for (const client of sockets.clients) client.terminate();
      http.closeAllConnections();
      http.close();
    },
  };
}
