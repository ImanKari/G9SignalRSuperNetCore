// The network gate (src/networkGate.ts): an «offline» answer fails a socket's connect as no network would, and
// dropG9Sockets cuts an OPEN socket the way a lost network does — close 1006, not clean — so a client's reconnect runs.
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocketServer } from 'ws';
import { createLynxWebSocket, dropG9Sockets, G9LynxWebSocket, type G9LynxSocketEvent, openG9Sockets, setG9NetworkGate } from '../src/index.js';
import { natives, until } from './helpers/native.js';

async function echoServer(): Promise<{ url: string; close(): Promise<void> }> {
  const server = createServer();
  const wss = new WebSocketServer({ server });
  wss.on('connection', (socket) => socket.on('message', (data, binary) => socket.send(data, { binary })));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  return {
    url: `ws://127.0.0.1:${port}/hub`,
    close: () =>
      new Promise<void>((resolve) => {
        for (const client of wss.clients) client.terminate();
        wss.close(() => server.close(() => resolve()));
      }),
  };
}

const collect = (socket: G9LynxWebSocket) => {
  const events: G9LynxSocketEvent[] = [];
  for (const type of ['open', 'error', 'close']) socket.addEventListener(type, (e) => events.push(e));
  return events;
};

let servers: Array<{ close(): Promise<void> }> = [];
afterEach(async () => {
  setG9NetworkGate(null);
  await Promise.all(servers.map((s) => s.close()));
  servers = [];
});

describe.each(natives())('the network gate over the %s', (_name, native) => {
  it('offline: the socket never opens and closes 1006, not clean', async () => {
    const server = await echoServer();
    servers.push(server);
    setG9NetworkGate((url, kind) => (kind === 'socket' && url.includes('/hub') ? { offline: true } : null));
    const Socket = createLynxWebSocket({ native });
    const socket = new Socket(server.url);
    const events = collect(socket);
    await until(() => socket.readyState === G9LynxWebSocket.CLOSED);
    expect(events.map((e) => e.type)).toEqual(['error', 'close']);
    expect(events[1]).toMatchObject({ code: 1006, wasClean: false });
    expect(openG9Sockets()).toEqual([]);
  });

  it('drop: an open socket is cut (1006), only the matching one, and leaves the list', async () => {
    const server = await echoServer();
    servers.push(server);
    const Socket = createLynxWebSocket({ native });
    const hub = new Socket(server.url);
    const other = new Socket(server.url.replace('/hub', '/other'));
    const events = collect(hub);
    await until(() => hub.readyState === G9LynxWebSocket.OPEN && other.readyState === G9LynxWebSocket.OPEN);
    expect(openG9Sockets().length).toBe(2);
    expect(dropG9Sockets('/HUB')).toBe(1);
    await until(() => hub.readyState === G9LynxWebSocket.CLOSED);
    expect(events.find((e) => e.type === 'close')).toMatchObject({ code: 1006, wasClean: false });
    expect(other.readyState).toBe(G9LynxWebSocket.OPEN);
    expect(openG9Sockets()).toEqual([server.url.replace('/hub', '/other')]);
    other.close();
    await until(() => other.readyState === G9LynxWebSocket.CLOSED);
    expect(openG9Sockets()).toEqual([]);
  });

  it('no gate: nothing changes, and a throwing gate counts as no answer', async () => {
    const server = await echoServer();
    servers.push(server);
    setG9NetworkGate(() => {
      throw new Error('a broken gate');
    });
    const Socket = createLynxWebSocket({ native });
    const socket = new Socket(server.url);
    await until(() => socket.readyState === G9LynxWebSocket.OPEN);
    socket.close();
    await until(() => socket.readyState === G9LynxWebSocket.CLOSED);
  });
});
