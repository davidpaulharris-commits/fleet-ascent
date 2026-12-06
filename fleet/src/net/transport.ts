// Message channels for online games. Supabase Realtime (broadcast) when a project is configured in config.ts;
// otherwise the browser's BroadcastChannel, which only links tabs on the same computer (handy for testing).
import { SUPABASE_URL, SUPABASE_KEY } from './config';

export type Handler = (payload: any) => void;
export interface Chan {
  send(event: string, payload: unknown): void;
  on(event: string, fn: Handler): void;
  ready: Promise<void>;
  close(): void;
}

export const onlineReady = () => !!(SUPABASE_URL && SUPABASE_KEY);
export const transportName = () => onlineReady() ? 'Supabase' : 'this computer only (no Supabase project set)';

// ---------------------------------------------------------------- Supabase Realtime
let client: any = null;
async function supa() {
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(SUPABASE_URL, SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 40 } } });
  }
  return client;
}

class SupaChan implements Chan {
  private ch: any = null;
  private handlers = new Map<string, Handler[]>();
  private queue: [string, unknown][] = [];
  ready: Promise<void>;
  constructor(topic: string) {
    this.ready = (async () => {
      const c = await supa();
      const ch = c.channel(topic, { config: { broadcast: { self: false, ack: false } } });
      ch.on('broadcast', { event: '*' }, (m: { event: string; payload: unknown }) => { for (const f of this.handlers.get(m.event) ?? []) f(m.payload); });
      await new Promise<void>((res, rej) => {
        const t = setTimeout(() => rej(new Error('Could not reach the game server')), 12000);
        ch.subscribe((status: string) => {
          if (status === 'SUBSCRIBED') { clearTimeout(t); res(); }
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(t); rej(new Error('Could not reach the game server')); }
        });
      });
      this.ch = ch;
      for (const [e, p] of this.queue) this.send(e, p);
      this.queue = [];
    })();
  }
  private closed = false;
  send(event: string, payload: unknown) {
    if (this.closed) return;
    if (!this.ch) { this.queue.push([event, payload]); return; }
    this.ch.send({ type: 'broadcast', event, payload });
  }
  on(event: string, fn: Handler) { const a = this.handlers.get(event) ?? []; a.push(fn); this.handlers.set(event, a); }
  close() { this.closed = true; if (this.ch && client) client.removeChannel(this.ch); this.ch = null; }
}

// ---------------------------------------------------------------- same-computer fallback
class LocalChan implements Chan {
  private bc: BroadcastChannel;
  private handlers = new Map<string, Handler[]>();
  ready = Promise.resolve();
  constructor(topic: string) {
    this.bc = new BroadcastChannel(topic);
    this.bc.onmessage = (m) => { const { event, payload } = m.data; for (const f of this.handlers.get(event) ?? []) f(payload); };
  }
  private closed = false;
  send(event: string, payload: unknown) { if (!this.closed) this.bc.postMessage({ event, payload }); }
  on(event: string, fn: Handler) { const a = this.handlers.get(event) ?? []; a.push(fn); this.handlers.set(event, a); }
  close() { this.closed = true; this.bc.close(); }
}

export function channel(topic: string): Chan {
  return onlineReady() ? new SupaChan(topic) : new LocalChan(topic);
}
