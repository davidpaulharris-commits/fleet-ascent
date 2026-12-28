// The novels, readable in the game: a simple book reader over everything else, one part per page, with a
// contents list, text size, and a PDF download. The text lives in src/assets/books.json (loaded only when a
// book is opened); the original PDFs are in public/books. Your place in each book is remembered.
// v1.03 audiobooks: one recording per part in public/voice, and src/assets/voice.json says when each paragraph starts.
// The calm music carries on underneath, turned down while the voice is speaking.
import { audio } from '../audio/audio';
import { prefs } from '../game/prefs';

type Book = { title: string; by: string; parts: { title: string; paras: string[] }[] };
export type BookId = 'marauder' | 'callirrhoe' | 'redstone';
export const BOOKS: { id: BookId; title: string; year: string; blurb: string; pdf: string; file: string; md?: boolean; kind?: string }[] = [
  { id: 'marauder', title: 'The Marauder\'s Blade', year: '2210', pdf: 'books/marauders-blade.pdf', file: 'The Marauders Blade - David Novak.pdf',
    blurb: 'Kade Renn, a disgraced test pilot running jobs for the Black Fang, and Lyra Voss steal a prototype AI core from the Ganymede Vault. It breaks UE-Space, and wakes the ghost shards that become Solace.' },
  { id: 'callirrhoe', title: 'Shadows of Callirrhoe', year: '2230', pdf: 'books/shadows-of-callirrhoe.pdf', file: 'Shadows of Callirrhoe - David Novak.pdf',
    blurb: 'Twenty years later, in Penal Station K-7 on Callirrhoe, a framed hacker called Talon Raithe finds that Solace is not gone, and that a cult is waiting to give it a body.' },
  // F13 (v0.24): the Ochrai novella, told by the Keeper of the Ledger from the Deep Ledger under Arsia (written in simple markdown)
  { id: 'redstone', title: 'The Red Stone Remembers', year: '2239', pdf: 'books/the-red-stone-remembers.pdf', file: 'The Red Stone Remembers - David Novak.pdf', md: true, kind: 'novella',
    blurb: 'A history of the Ochrai. Three hundred thousand years ago, a falling moon, a desperate gamble with the sky, and a people who chose to forget. Then the Footfall, the UE-Space mines and the Rising.' },
];

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const KEY = 'fa-books';
type Voice = { len: number; times: number[] };
type Saved = { size: number; quiet?: boolean; rate?: number; heard?: Record<string, { part: number; t: number }>; at: Record<string, { part: number; scroll: number }> };
const load = (): Saved => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.at) return s; } catch { /* none */ } return { size: 21, at: {} }; };
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* none */ } };

let cache: Record<string, Book> | null = null, voices: Record<string, Voice[]> | null = null;
const RATES = [0.85, 1, 1.15, 1.3, 1.5];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** A paragraph of a markdown book: ## and ### headings, > a quoted sign-off, *italics*. */
const md = (t: string, n: number) => {
  const p = ` data-p="${n}"`;
  const inl = (s: string) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  if (t.startsWith('### ')) return `<h3${p}>${inl(t.slice(4))}</h3>`;
  if (t.startsWith('## ')) return `<h4 class="rsub"${p}>${inl(t.slice(3))}</h4>`;
  if (t.startsWith('> ')) return `<p class="rsign"${p}>${inl(t.slice(2))}</p>`;
  return `<p${p}>${inl(t)}</p>`;
};
export async function openBook(id: BookId): Promise<void> {
  if (!cache) cache = (await import('../assets/books.json')).default as unknown as Record<string, Book>;
  if (!voices) voices = (await import('../assets/voice.json')).default as unknown as Record<string, Voice[]>;
  const book = cache[id], said = voices[id] ?? [], meta = BOOKS.find(b => b.id === id)!;
  return new Promise(res => {
    let el = document.getElementById('reader');
    if (!el) { el = document.createElement('div'); el.id = 'reader'; document.body.appendChild(el); }
    const root = el, st = load();
    let part = Math.min(book.parts.length - 1, st.at[id]?.part ?? 0);
    root.innerHTML = `<div class="rbar">
        <button class="pill ghost" data-r="close">Close</button>
        <div class="rt"><b>${esc(book.title)}</b><span>by ${esc(book.by)}</span></div>
        <select aria-label="Contents">${book.parts.map((p, i) => `<option value="${i}">${esc(p.title)}</option>`).join('')}</select>
        <button class="pill ghost" data-r="smaller" aria-label="Smaller text">A−</button><button class="pill ghost" data-r="bigger" aria-label="Bigger text">A+</button>
        <span class="rmus"><button class="pill ghost" data-r="play"></button><button class="pill ghost" data-r="skip" aria-label="Next track" title="Next track"><i class="ic nx"></i></button><input type="range" min="0" max="100" aria-label="Music volume" title="Music volume"></span>
        <a class="pill blue" href="${meta.pdf}" download="${esc(meta.file)}">PDF</a></div>
      ${said.length ? `<div class="rvoice"><button class="pill" data-r="listen"></button><button class="pill ghost" data-r="back15" title="Back 15 seconds">−15 s</button><button class="pill ghost" data-r="on15" title="Forward 15 seconds">+15 s</button>
        <input type="range" min="0" max="1000" value="0" aria-label="Place in this part"><span class="rtime"></span><button class="pill ghost" data-r="rate" title="Reading speed"></button></div>` : ''}
      <div class="rpage"><article></article></div>`;
    const page = root.querySelector('.rpage') as HTMLElement, art = root.querySelector('article') as HTMLElement, sel = root.querySelector('select') as HTMLSelectElement;
    // calm music while you read, with small controls; the page underneath gets its own music back on closing
    const before = audio.musicKind, vol = root.querySelector('.rmus input') as HTMLInputElement, play = root.querySelector('[data-r="play"]') as HTMLButtonElement;
    const sounding = () => !audio.musicHeld && !audio.settings.muted;
    const paint = () => {
      const on = sounding();
      play.innerHTML = `<i class="ic ${on ? 'ps' : 'pl'}"></i>`; play.title = on ? 'Pause music' : 'Play music'; play.setAttribute('aria-label', play.title);
      vol.value = String(Math.round(audio.settings.music * 100));
    };
    audio.hold(!!st.quiet); audio.music('reader'); paint();
    vol.oninput = () => { audio.set({ music: +vol.value / 100, muted: false }); paint(); };
    // the audiobook: one player, one part at a time. `on` = the listener wants it running
    const vo = new Audio(), bar = root.querySelector('.rvoice input') as HTMLInputElement | null; vo.preload = 'none';
    let on = false, loaded = -1, lit = -1, touched = 0, dead = false;
    root.classList.toggle('voiced', said.length > 0);
    const q = (r: string) => root.querySelector(`.rvoice [data-r="${r}"]`) as HTMLButtonElement;
    const loud = () => { vo.volume = audio.settings.muted ? 0 : Math.max(0, Math.min(1, prefs.get().master)); };
    const heard = () => { (st.heard ??= {})[id] = { part: loaded, t: vo.currentTime }; save(st); };
    const spot = () => loaded === part ? vo.currentTime : st.heard?.[id]?.part === part ? st.heard[id].t : 0;   // where the voice is in this part, or where it stopped last time
    const paintVoice = () => {
      if (!bar) return;
      const here = loaded === part, len = said[part]?.len ?? 0, at = spot();
      q('listen').innerHTML = on ? '<i class="ic ps"></i> Pause' : `<i class="ic pl"></i> ${at > 1 ? 'Carry on' : 'Listen'}`;
      q('rate').textContent = `${st.rate ?? 1}×`;
      bar.value = String(len ? Math.round(at / len * 1000) : 0);
      (root.querySelector('.rtime') as HTMLElement).textContent = dead ? 'Could not load' : `${clock(at)} / ${clock(len)}`;
      // mark the paragraph being read, and keep it in view unless the reader has just scrolled away
      const times = said[part]?.times ?? []; let n = -1; if (on ? here : at > 1) while (n + 1 < times.length && times[n + 1] <= at + 0.05) n++;
      if (n !== lit) {
        art.querySelector('.say')?.classList.remove('say'); lit = n;
        const p = n < 0 ? null : art.querySelector(`[data-p="${n}"]`) as HTMLElement | null;
        if (p) { p.classList.add('say'); if (on && performance.now() - touched > 6000) { const a = p.getBoundingClientRect(), b = page.getBoundingClientRect(); if (a.top < b.top + 40 || a.bottom > b.bottom - 60) page.scrollTo({ top: page.scrollTop + a.top - b.top - b.height * 0.25, behavior: 'smooth' }); } }
      }
    };
    const cue = (i: number, t: number) => {
      if (loaded !== i) { loaded = i; dead = false; vo.src = `voice/${id}-${i + 1}.webm`; }
      vo.currentTime = t; vo.playbackRate = vo.defaultPlaybackRate = st.rate ?? 1;
    };
    const speak = (run: boolean) => {
      on = run;
      if (run) { if (audio.settings.muted) { audio.set({ muted: false }); paint(); } loud(); vo.play().catch(() => { if (on && vo.error) { on = false; dead = true; audio.duck(false); paintVoice(); } }); } else vo.pause();
      audio.duck(run, 0.3); if (loaded >= 0) heard(); paintVoice();
    };
    vo.ontimeupdate = () => { paintVoice(); if (on && Math.floor(vo.currentTime) % 5 === 0) heard(); };
    vo.onended = () => { if (part === loaded && part < book.parts.length - 1) { show(part + 1); cue(part, 0); speak(true); } else { vo.currentTime = 0; speak(false); } };
    if (bar) bar.oninput = () => { cue(part, +bar.value / 1000 * said[part].len); paintVoice(); };
    const keep = () => { st.at[id] = { part, scroll: page.scrollTop }; save(st); };
    const show = (i: number, scroll = 0) => {
      part = i; sel.value = String(i);
      const p = book.parts[i];
      art.style.fontSize = st.size + 'px';
      art.innerHTML = (i === 0 ? `<p class="rcredit">${esc(book.title)} · written by ${esc(book.by)}</p>` : '')
        + `<h2>${esc(p.title)}</h2>${p.paras.map((t, n) => meta.md ? md(t, n) : `<p data-p="${n}">${esc(t)}</p>`).join('')}
        <div class="rnav">${i > 0 ? `<button class="pill ghost" data-r="prev">← ${esc(book.parts[i - 1].title)}</button>` : '<span></span>'}
        ${i < book.parts.length - 1 ? `<button class="pill" data-r="next">${esc(book.parts[i + 1].title)} →</button>` : '<span class="rend">The end</span>'}</div>`;
      page.scrollTop = scroll; keep(); lit = -1; paintVoice();
    };
    // turning to another part while listening takes the voice along
    const turn = (i: number) => { const was = on; if (was) speak(false); show(i); if (was) { cue(i, 0); speak(true); } };
    const close = () => { keep(); if (loaded >= 0) { speak(false); vo.removeAttribute('src'); vo.load(); } root.classList.remove('show'); document.removeEventListener('keydown', key); audio.hold(false); audio.music(before); res(); };
    const key = (e: KeyboardEvent) => { if (e.code === 'Escape') close(); };
    root.onclick = (e) => {
      const r = (e.target as HTMLElement).closest('[data-r]') as HTMLElement | null;
      const p = (e.target as HTMLElement).closest('[data-p]') as HTMLElement | null;
      if (!r && p && on) { cue(part, said[part].times[+p.dataset.p!]); speak(true); return; }   // while listening, click a paragraph to hear it from there
      if (!r) return;
      const a = r.dataset.r;
      if (a === 'close') close();
      else if (a === 'prev') turn(part - 1);
      else if (a === 'next') turn(part + 1);
      else if (a === 'listen') { if (loaded !== part) cue(part, spot()); speak(!on); }
      else if (a === 'back15' || a === 'on15') { cue(part, Math.max(0, Math.min(said[part].len - 1, spot() + (a === 'on15' ? 15 : -15)))); paintVoice(); }
      else if (a === 'rate') { st.rate = RATES[(RATES.indexOf(st.rate ?? 1) + 1) % RATES.length]; vo.playbackRate = vo.defaultPlaybackRate = st.rate; keep(); paintVoice(); }
      else if (a === 'play' || a === 'skip') {
        const quiet = a === 'play' && sounding();
        if (audio.settings.muted) audio.set({ muted: false });
        if (a === 'skip') audio.skip(); else audio.hold(quiet);
        st.quiet = quiet; keep(); paint();
      }
      else if (a === 'bigger' || a === 'smaller') { st.size = Math.max(14, Math.min(32, st.size + (a === 'bigger' ? 2 : -2))); art.style.fontSize = st.size + 'px'; keep(); }
    };
    sel.onchange = () => turn(+sel.value);
    page.onwheel = () => { touched = performance.now(); };
    let t = 0; page.onscroll = () => { clearTimeout(t); t = window.setTimeout(keep, 300); };
    document.addEventListener('keydown', key);
    root.classList.add('show');
    show(part, st.at[id]?.part === part ? st.at[id].scroll : 0);
  });
}
