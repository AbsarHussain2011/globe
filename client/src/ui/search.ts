import type { Cached, CountrySuggestion } from '../../../shared/types';
import { $, esc, flagEmoji, setVisible } from '../lib/dom';
import { api } from '../lib/api';
import { state } from '../state';
import { renderQuakes } from './quakes';
import { renderNeo } from './nasa';
import { selectCountry } from './countries';

let items: CountrySuggestion[] = [];
let active = -1;
let seq = 0;
let timer: number | undefined;

const input = () => $('#search') as HTMLInputElement;

function close(): void {
  setVisible($('#suggest'), false);
  input().setAttribute('aria-expanded', 'false');
  active = -1;
}

function render(): void {
  const ul = $('#suggest');
  ul.innerHTML = items
    .map((c, i) => `<li role="option" data-i="${i}" aria-selected="${i === active}" class="flex cursor-pointer items-center gap-2.5 rounded-[2px] border-l-2 px-2.5 py-1.5 text-[13px] ${i === active ? 'border-accent bg-raised' : 'border-transparent hover:bg-raised'}"><span class="text-base">${flagEmoji(c.code)}</span><span class="font-medium text-fg">${esc(c.name)}</span><small class="ml-auto font-mono text-[10.5px] text-mute">${esc(c.region ?? '')}</small></li>`)
    .join('');
  setVisible(ul, items.length > 0);
  input().setAttribute('aria-expanded', String(items.length > 0));
}

function pick(c: CountrySuggestion): void {
  input().value = c.name;
  state.q = ''; // text filter off: we are navigating the globe, not filtering lists
  renderQuakes(); renderNeo();
  close();
  void selectCountry({ code: c.code });
}

async function suggest(q: string): Promise<void> {
  const mine = ++seq;
  try {
    const r = await api<Cached<CountrySuggestion[]>>('/api/countries/suggest?q=' + encodeURIComponent(q));
    if (mine !== seq) return; // a newer query is in flight
    items = r.data;
    active = -1;
    render();
  } catch {
    if (mine === seq) { items = []; render(); }
  }
}

export function initSearch(): void {
  const el = input();

  el.addEventListener('input', () => {
    const q = el.value.trim();
    state.q = q; // also filters quakes / NEOs by text
    renderQuakes(); renderNeo();
    window.clearTimeout(timer);
    if (q.length < 2) { seq++; items = []; render(); return; }
    timer = window.setTimeout(() => void suggest(q), 220);
  });

  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      render();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const q = el.value.trim();
      if (items[active] ?? items[0]) pick(items[active] ?? items[0]);
      else if (q) { close(); void selectCountry({ q }); } // suggestions not back yet: resolve directly
    } else if (e.key === 'Escape') {
      close(); el.blur();
    }
  });

  $('#suggest').addEventListener('mousedown', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('li[data-i]');
    if (li) { e.preventDefault(); pick(items[Number(li.dataset.i)]); }
  });
  el.addEventListener('blur', () => window.setTimeout(close, 120));
  el.addEventListener('focus', () => { if (items.length) render(); });

  // "/" focuses the search box
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) { e.preventDefault(); el.focus(); el.select(); }
  });
}
