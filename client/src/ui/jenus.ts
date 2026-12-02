import type { JenusRequest, JenusResponse } from '../../../shared/types';
import { BRAND } from '../config/branding';
import { $, esc } from '../lib/dom';
import { ApiError, api } from '../lib/api';
import { state } from '../state';
import { isPanelVisible, setView } from './views';

const history: NonNullable<JenusRequest['history']> = [];
let busy = false;

const inline = (t: string) =>
  t.replace(/\*\*(.+?)\*\*/g, '<b class="text-white">$1</b>').replace(/`(.+?)`/g, '<code class="rounded bg-black/30 px-1">$1</code>');

/** Tiny safe markdown: paragraphs, bullets, **bold**, `code`. Input is escaped first. */
function md(s: string): string {
  let html = '', inList = false;
  for (const raw of esc(s).split('\n')) {
    const li = raw.match(/^\s*[-*•]\s+(.*)$/);
    if (li) {
      if (!inList) { html += '<ul class="my-1 list-disc space-y-0.5 pl-4">'; inList = true; }
      html += `<li>${inline(li[1])}</li>`;
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      if (raw.trim()) html += `<p>${inline(raw)}</p>`;
    }
  }
  return html + (inList ? '</ul>' : '');
}

function addMsg(cls: 'bot' | 'user', html: string): HTMLElement {
  const d = document.createElement('div');
  d.className = 'msg ' + cls;
  d.innerHTML = html;
  $('#chat').append(d);
  $('#chat').scrollTop = 1e9;
  return d;
}

const typing = '<span class="inline-flex gap-1"><i class="size-1.5 animate-blink rounded-full bg-glow"></i><i class="size-1.5 animate-blink rounded-full bg-glow [animation-delay:.2s]"></i><i class="size-1.5 animate-blink rounded-full bg-glow [animation-delay:.4s]"></i></span> <small class="ml-1 text-mute">fetching live data…</small>';

export async function askJenus(question: string): Promise<void> {
  if (busy) return;
  // make sure the chat is on screen (e.g. asked from the country card while in "World Map")
  if (!isPanelVisible('jenus')) setView('overview');
  busy = true;
  ($('#ask-btn') as HTMLButtonElement).disabled = true;

  addMsg('user', esc(question));
  const pending = addMsg('bot', typing);
  const c = state.country;
  const body: JenusRequest = { question, history: history.slice(-10), focus: c ? { country: c.name, lat: c.lat, lon: c.lon } : undefined };
  try {
    const r = await api<JenusResponse>('/api/jenus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    pending.innerHTML = md(r.answer) +
      (r.sources.length ? `<div class="mt-2 flex flex-wrap gap-1">${r.sources.map((s) => `<span class="chipsrc">● ${esc(s)}</span>`).join('')}</div>` : '');
    history.push({ role: 'user', text: question }, { role: 'model', text: r.answer });
  } catch (err) {
    pending.innerHTML = err instanceof ApiError && err.status === 503
      ? `⚠️ ${esc(BRAND.agentName)} is not connected yet. Add <code class="rounded bg-black/30 px-1">GEMINI_API_KEY</code> to your <code class="rounded bg-black/30 px-1">.env</code> (or Railway variables) and restart the server.`
      : `⚠️ ${esc((err as Error).message)}`;
  } finally {
    busy = false;
    ($('#ask-btn') as HTMLButtonElement).disabled = false;
    $('#chat').scrollTop = 1e9;
  }
}

/** Shows whether the server has a Gemini key. Called once the status check returns. */
export function setJenusBadge(configured: boolean | null): void {
  if (configured !== false) return;
  const b = $('#jenus-badge');
  b.textContent = 'NO API KEY';
  b.className = 'ml-auto rounded-full border border-warn/60 px-2 py-0.5 text-[10px] font-normal text-warn';
  addMsg('bot', `⚠️ ${esc(BRAND.agentName)} needs <code class="rounded bg-black/30 px-1">GEMINI_API_KEY</code> on the server. Add it to <code class="rounded bg-black/30 px-1">.env</code> and restart <code class="rounded bg-black/30 px-1">npm run dev</code>.`);
}

export function setPrompts(prompts: string[]): void {
  $('#prompts').innerHTML = prompts.map((p) => `<button type="button" class="prompt-btn">${esc(p)}</button>`).join('');
}

export function initJenus(): void {
  addMsg('bot', esc(BRAND.agentGreeting));
  setPrompts(BRAND.suggestedPrompts);
  $('#prompts').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('.prompt-btn');
    if (b) void askJenus(b.textContent ?? '');
  });
  $('#ask').onsubmit = (e) => {
    e.preventDefault();
    const input = $('#q') as HTMLInputElement;
    const q = input.value.trim();
    if (q) { input.value = ''; void askJenus(q); }
  };
}
