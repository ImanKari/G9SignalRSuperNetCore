// A test seam for the network a hub connection sees on Lynx: a gate every socket and every hub HTTP request asks first,
// and a way to cut the sockets that are open — the way a dropped network does (close 1006, no clean handshake), so the
// client's real reconnect path runs, not a hand-called handler. Nothing sets a gate in a production build: then every
// check is one null test.
//
//   setG9NetworkGate((url, kind) => (url.includes('/hub') ? { offline: true } : null));   // connecting fails
//   dropG9Sockets('/hub');                                                                 // open sockets drop now
//
// The state lives on globalThis: a page that bundles this package twice (two libraries each with their copy) still has
// ONE gate and ONE list of sockets.

/** What the gate says about one connection attempt: offline = it fails as if there were no network. */
export type G9NetworkGateAnswer = { readonly offline: boolean } | null;
/** `kind`: a WebSocket being opened, or an HTTP request of the hub connection (negotiate, long polling). */
export type G9NetworkGate = (url: string, kind: 'socket' | 'http') => G9NetworkGateAnswer;

interface OpenSocket {
  readonly url: string;
  drop(reason: string): void;
}

interface GateState {
  gate: G9NetworkGate | null;
  readonly open: Set<OpenSocket>;
}

const KEY = Symbol.for('g9.signalr.networkGate');

function state(): GateState {
  const g = globalThis as unknown as Record<symbol, GateState | undefined>;
  let s = g[KEY];
  if (!s) {
    s = { gate: null, open: new Set() };
    g[KEY] = s;
  }
  return s;
}

/** Install (or with null, remove) the gate. */
export function setG9NetworkGate(gate: G9NetworkGate | null): void {
  state().gate = gate;
}

/** The gate's answer for one attempt; a throwing gate counts as no answer. */
export function g9NetworkGate(url: string, kind: 'socket' | 'http'): G9NetworkGateAnswer {
  const gate = state().gate;
  if (!gate) return null;
  try {
    return gate(url, kind);
  } catch {
    return null;
  }
}

/** A socket tells the registry it is open (and when it is gone), so dropG9Sockets can reach it. */
export function trackG9Socket(socket: OpenSocket): () => void {
  const open = state().open;
  open.add(socket);
  return () => {
    open.delete(socket);
  };
}

/** Drop every open socket whose URL contains `match` (case-insensitive; none = all). Returns how many. */
export function dropG9Sockets(match?: string, reason = 'The connection was dropped (G9 network gate).'): number {
  const m = match?.toLowerCase();
  let n = 0;
  for (const socket of [...state().open]) {
    if (m && !socket.url.toLowerCase().includes(m)) continue;
    socket.drop(reason);
    n++;
  }
  return n;
}

/** How many sockets are open now (and to where): for a test to see what it is about to drop. */
export function openG9Sockets(): string[] {
  return [...state().open].map((s) => s.url);
}
