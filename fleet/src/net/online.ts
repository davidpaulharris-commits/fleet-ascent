// Online lobby and in-game links. One player hosts: their browser runs the battle. Friends join with a room code
// (or the host's link / QR code), pick a species and colour, and send orders; the host sends back what they can see.
import { channel, type Chan } from './transport';
import { SnapWriter, SnapReader, type Snap } from './sync';
import type { Session, NetLink } from '../game/Session';
import type { Command } from '../game/World';
import { BotAI } from '../game/ai';
import { SPECIES, PLAYER_COLOURS, VERSION, type GameSetup, type SpeciesId, type Difficulty, type Side, type Vision } from '../game/data';

export type SeatKind = 'host' | 'friend' | 'bot' | 'open';
export interface Seat { kind: SeatKind; pid?: string; name?: string; species: SpeciesId; colour: string; team: number; seen?: number; was?: string }   // was: a rematch seat held for this player
export interface LobbyState { code: string; map: string; difficulty: Difficulty; seats: Seat[]; vision?: Vision; v?: string }   // v: the host's game version

const SNAP_EVERY = 0.2;      // seconds between snapshots (5 a second keeps well inside Supabase's free message allowance)
const TIMEOUT = 15;          // seconds without word from a player before a bot takes over their fleet
const topic = (code: string) => `fleetascent-${code}`;
const seatTopic = (code: string, seat: number) => `fleetascent-${code}-s${seat}`;
export const myPid = (() => { try { let p = sessionStorage.getItem('fa-pid'); if (!p) { p = Math.random().toString(36).slice(2, 10); sessionStorage.setItem('fa-pid', p); } return p; } catch { return Math.random().toString(36).slice(2, 10); } })();
export function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; return Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); }
/** On itch.io the game sits in a frame at a throwaway address, so invites go to the game's own site (same server, so both can play together). */
const onItch = /(^|\.)itch\.(zone|io)$/.test(location.hostname);
export function joinLink(code: string) { return `${onItch ? 'https://fleetascent.co.uk/' : location.origin + location.pathname}?join=${code}`; }
export const toSetup = (st: LobbyState): GameSetup => ({ map: st.map, difficulty: st.difficulty, vision: st.vision ?? 'full',
  players: st.seats.map(s => ({ species: s.species, colour: s.colour, team: s.team, human: s.kind === 'host' || s.kind === 'friend' })) });

// ================================================================ lobby (before the battle)
export class HostLobby {
  ch: Chan;
  state: LobbyState;
  onChange: () => void = () => {};
  private timer: number;
  constructor(state: LobbyState) {
    this.state = state; state.v = VERSION;
    this.ch = channel(topic(state.code));
    this.ch.on('hello', (m: { pid: string; name: string; v?: string }) => this.hello(m));
    this.ch.on('pick', (m: { pid: string; species: SpeciesId; colour: string; name?: string }) => this.pick(m));
    this.ch.on('leave', (m: { pid: string }) => { const s = this.state.seats.find(x => x.pid === m.pid); if (s) { s.kind = 'open'; delete s.pid; delete s.name; this.changed(); } });
    this.ch.on('ping', (m: { pid: string }) => { const s = this.state.seats.find(x => x.pid === m.pid); if (s) s.seen = performance.now(); });
    this.timer = window.setInterval(() => {
      // friends who have gone quiet lose their seat
      const now = performance.now();
      for (const s of this.state.seats) if (s.kind === 'friend' && now - (s.seen ?? now) > 10000) { s.kind = 'open'; delete s.pid; delete s.name; this.onChange(); }
      this.broadcast();
    }, 2000);
    this.ch.ready.then(() => this.broadcast()).catch(() => {});
  }
  private broadcast() { this.ch.send('lobby', this.state); }
  private changed() { this.broadcast(); this.onChange(); }
  private hello(m: { pid: string; name: string; v?: string }) {
    // different versions have different ships and rules, so the battle would drift apart. v1.0.0 sends no version and only knows 'full'
    if (m.v !== VERSION) { this.ch.send(m.v ? 'version' : 'full', { pid: m.pid, v: VERSION }); return; }
    let s = this.state.seats.find(x => x.pid === m.pid);
    if (!s) {
      const open = this.state.seats.filter(x => x.kind === 'open');
      s = open.find(x => x.was === m.pid) ?? open.find(x => !x.was) ?? open[0];
      if (!s) { this.ch.send('full', { pid: m.pid }); return; }
      s.kind = 'friend'; s.pid = m.pid;
    }
    s.name = (m.name || 'Commander').slice(0, 16); s.seen = performance.now();
    this.changed();
  }
  private pick(m: { pid: string; species: SpeciesId; colour: string; name?: string }) {
    const s = this.state.seats.find(x => x.pid === m.pid); if (!s) return;
    if (SPECIES[m.species]?.playable) s.species = m.species;
    if (PLAYER_COLOURS.includes(m.colour) && !this.state.seats.some(x => x !== s && x.colour === m.colour)) s.colour = m.colour;
    if (m.name) s.name = m.name.slice(0, 16);
    s.seen = performance.now();
    this.changed();
  }
  /** host's own changes (map, seat kinds, their species) */
  update(fn: (st: LobbyState) => void) { fn(this.state); this.changed(); }
  get waiting() { return this.state.seats.filter(s => s.kind === 'open').length; }
  /** Start: empty seats become bots. Returns the game setup and which player sits where. */
  start() {
    clearInterval(this.timer);
    for (const s of this.state.seats) if (s.kind === 'open') s.kind = 'bot';
    const setup = toSetup(this.state);
    this.ch.send('start', { setup, pids: this.state.seats.map(s => s.pid ?? null) });
    return setup;
  }
  close(notify = true) { clearInterval(this.timer); if (notify) this.ch.send('bye', {}); setTimeout(() => this.ch.close(), 300); }
}

const mismatch = (v?: string) => `The host is playing ${v ?? 'an older version'} and you have ${VERSION}. Both of you need the same version: refresh the page on both computers, then try again.`;

export class ClientLobby {
  ch: Chan;
  code: string;
  state: LobbyState | null = null;
  seat = -1;
  name: string;
  onChange: () => void = () => {};
  onStart: (setup: GameSetup, seat: number) => void = () => {};
  onClosed: (why: string) => void = () => {};
  private timer: number;
  private heard = false;
  constructor(code: string, name: string) {
    this.code = code.toUpperCase(); this.name = name;
    this.ch = channel(topic(this.code));
    this.ch.on('lobby', (st: LobbyState) => {
      if (st.v !== VERSION) { this.fail(mismatch(st.v)); return; }
      this.heard = true;
      this.state = st; this.seat = st.seats.findIndex(s => s.pid === myPid);
      this.onChange();
    });
    this.ch.on('full', (m: { pid: string }) => { if (m.pid === myPid) this.fail('That game is full.'); });
    this.ch.on('version', (m: { pid: string; v?: string }) => { if (m.pid === myPid) this.fail(mismatch(m.v)); });
    this.ch.on('bye', () => this.fail('The host closed the game.'));
    this.ch.on('start', (m: { setup: GameSetup; pids: (string | null)[] }) => {
      const seat = m.pids.indexOf(myPid);
      if (seat < 0) { this.fail('The game started without you.'); return; }
      clearInterval(this.timer);
      this.onStart(m.setup, seat);
    });
    let tries = 0;
    this.timer = window.setInterval(() => {
      if (this.seat < 0) this.ch.send('hello', { pid: myPid, name: this.name, v: VERSION }); else this.ch.send('ping', { pid: myPid });
      if (!this.heard && ++tries > 6) this.fail(`No game found with code ${this.code}. Check the code, and that the host's lobby is still open.`);
    }, 2000);
    this.ch.ready.then(() => this.ch.send('hello', { pid: myPid, name: this.name, v: VERSION })).catch(() => this.fail('Could not reach the game server.'));
  }
  private failed = false;
  private fail(why: string) { if (this.failed) return; this.failed = true; clearInterval(this.timer); this.ch.close(); this.onClosed(why); }
  pick(species: SpeciesId, colour: string) { this.ch.send('pick', { pid: myPid, species, colour, name: this.name }); }
  leave() { clearInterval(this.timer); this.ch.send('leave', { pid: myPid }); setTimeout(() => this.ch.close(), 300); }
}

// ================================================================ in the battle
export class HostNet implements NetLink {
  role = 'host' as const;
  private writer: SnapWriter;
  private seats = new Map<Side, { pid: string; last: number; ch: Chan; dropped: boolean }>();
  private acc = 0;
  onPlayerLost: (seat: Side) => void = () => {};
  constructor(private s: Session, private ch: Chan, code: string, pids: (string | null)[], private hostPid: string) {
    const w = s.world;
    this.writer = new SnapWriter(w);
    w.sfxOut = [];
    pids.forEach((pid, seat) => {
      if (!pid || pid === hostPid) return;
      w.views.get(seat)!.remote = true;
      this.seats.set(seat, { pid, last: performance.now(), ch: channel(seatTopic(code, seat)), dropped: false });
    });
    ch.on('cmd', (m: { pid: string; seat: number; cmd: Command }) => {
      const st = this.seats.get(m.seat);
      if (!st || st.pid !== m.pid || st.dropped) return;
      st.last = performance.now();
      w.apply(m.seat, m.cmd);
    });
    ch.on('ping', (m: { pid: string }) => { for (const st of this.seats.values()) if (st.pid === m.pid) st.last = performance.now(); });
    ch.on('leave', (m: { pid: string }) => { for (const [seat, st] of this.seats) if (st.pid === m.pid) this.drop(seat, 'left the battle'); });
  }
  sendCommand() { /* the host applies its own commands directly */ }
  tick(dt: number) {
    this.acc += dt;
    const now = performance.now();
    for (const [seat, st] of this.seats) if (!st.dropped && now - st.last > TIMEOUT * 1000) this.drop(seat, 'lost connection');
    if (this.acc < SNAP_EVERY) return;
    this.acc = 0;
    const w = this.s.world;
    const fx = this.writer.takeFx(), sfx = w.sfxOut?.splice(0) ?? [];
    for (const [seat, st] of this.seats) if (!st.dropped) st.ch.send('snap', this.writer.build(seat, fx, sfx));
  }
  private drop(seat: Side, why: string) {
    const st = this.seats.get(seat); if (!st || st.dropped) return;
    st.dropped = true;
    const w = this.s.world;
    w.views.get(seat)!.remote = false;
    if (!w.players[seat].defeated) this.s.bots.push(new BotAI(seat, 'captain'));
    w.logAll(`${w.players[seat].sp.short} commander ${why}. A bot has taken command of their fleet.`, 'alert');
    this.onPlayerLost(seat);
  }
  /** The battle is over: tell the friends still here where the next lobby is. Said a few times, in case one gets lost. */
  rematch(code: string) { this.moved = true; for (const t of [0, 700, 1600]) setTimeout(() => this.ch.send('rematch', { code }), t); }
  private moved = false;
  leave() { if (!this.moved) this.ch.send('bye', {}); setTimeout(() => { this.ch.close(); for (const st of this.seats.values()) st.ch.close(); }, this.moved ? 2200 : 300); }
}

export class ClientNet implements NetLink {
  role = 'client' as const;
  private reader: SnapReader;
  private snapCh: Chan;
  private ping = 0;
  private lastSnap = performance.now();
  onHostGone: (why: string) => void = () => {};
  onRematch: (code: string) => void = () => {};
  private gone = false;
  constructor(private s: Session, private ch: Chan, code: string, private seat: Side) {
    const w = s.world;
    // this screen never runs the battle: only our own seat's view is kept
    for (const k of [...w.views.keys()]) if (k !== seat) w.views.delete(k);
    w.humans = [seat];
    this.reader = new SnapReader(w, seat);
    this.snapCh = channel(seatTopic(code, seat));
    this.snapCh.on('snap', (sn: Snap) => { this.lastSnap = performance.now(); this.reader.apply(sn); });
    ch.on('rematch', (m: { code: string }) => { if (this.gone) return; this.gone = true; this.onRematch(m.code); });
    ch.on('bye', () => this.lost('The host ended the game.'));
  }
  sendCommand(cmd: Command) { this.ch.send('cmd', { pid: myPid, seat: this.seat, cmd }); }
  tick(dt: number) {
    this.reader.tick(dt);
    this.ping -= dt;
    if (this.ping <= 0) { this.ping = 2; this.ch.send('ping', { pid: myPid }); }
    if (performance.now() - this.lastSnap > 12000 && this.s.world.winner === null) this.lost('Lost contact with the host.');
  }
  private lost(why: string) { if (this.gone) return; this.gone = true; this.onHostGone(why); }
  leave() { this.ch.send('leave', { pid: myPid }); setTimeout(() => { this.ch.close(); this.snapCh.close(); }, 300); }
}
