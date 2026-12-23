// The novels, readable in the game: a simple book reader over everything else, one part per page, with a
// contents list, text size, and a PDF download. The text lives in src/assets/books.json (loaded only when a
// book is opened); the original PDFs are in public/books. Your place in each book is remembered.
import { audio } from '../audio/audio';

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
type Saved = { size: number; quiet?: boolean; at: Record<string, { part: number; scroll: number }> };
const load = (): Saved => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.at) return s; } catch { /* none */ } return { size: 21, at: {} }; };
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* none */ } };

let cache: Record<string, Book> | null = null;

/** A paragraph of a markdown book: ## and ### headings, > a quoted sign-off, *italics*. */
const md = (t: string) => {
  const inl = (s: string) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  if (t.startsWith('### ')) return `<h3>${inl(t.slice(4))}</h3>`;
  if (t.startsWith('## ')) return `<h4 class="rsub">${inl(t.slice(3))}</h4>`;
  if (t.startsWith('> ')) return `<p class="rsign">${inl(t.slice(2))}</p>`;
  return `<p>${inl(t)}</p>`;
};
export async function openBook(id: BookId): Promise<void> {
  if (!cache) cache = (await import('../assets/books.json')).default as unknown as Record<string, Book>;
  const book = cache[id], meta = BOOKS.find(b => b.id === id)!;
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
    const keep = () => { st.at[id] = { part, scroll: page.scrollTop }; save(st); };
    const show = (i: number, scroll = 0) => {
      part = i; sel.value = String(i);
      const p = book.parts[i];
      art.style.fontSize = st.size + 'px';
      art.innerHTML = (i === 0 ? `<p class="rcredit">${esc(book.title)} · written by ${esc(book.by)}</p>` : '')
        + `<h2>${esc(p.title)}</h2>${p.paras.map(t => meta.md ? md(t) : `<p>${esc(t)}</p>`).join('')}
        <div class="rnav">${i > 0 ? `<button class="pill ghost" data-r="prev">← ${esc(book.parts[i - 1].title)}</button>` : '<span></span>'}
        ${i < book.parts.length - 1 ? `<button class="pill" data-r="next">${esc(book.parts[i + 1].title)} →</button>` : '<span class="rend">The end</span>'}</div>`;
      page.scrollTop = scroll; keep();
    };
    const close = () => { keep(); root.classList.remove('show'); document.removeEventListener('keydown', key); audio.hold(false); audio.music(before); res(); };
    const key = (e: KeyboardEvent) => { if (e.code === 'Escape') close(); };
    root.onclick = (e) => {
      const r = (e.target as HTMLElement).closest('[data-r]') as HTMLElement | null; if (!r) return;
      const a = r.dataset.r;
      if (a === 'close') close();
      else if (a === 'prev') show(part - 1);
      else if (a === 'next') show(part + 1);
      else if (a === 'play' || a === 'skip') {
        const quiet = a === 'play' && sounding();
        if (audio.settings.muted) audio.set({ muted: false });
        if (a === 'skip') audio.skip(); else audio.hold(quiet);
        st.quiet = quiet; keep(); paint();
      }
      else if (a === 'bigger' || a === 'smaller') { st.size = Math.max(14, Math.min(32, st.size + (a === 'bigger' ? 2 : -2))); art.style.fontSize = st.size + 'px'; keep(); }
    };
    sel.onchange = () => show(+sel.value);
    let t = 0; page.onscroll = () => { clearTimeout(t); t = window.setTimeout(keep, 300); };
    document.addEventListener('keydown', key);
    root.classList.add('show');
    show(part, st.at[id]?.part === part ? st.at[id].scroll : 0);
  });
}
