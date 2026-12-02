import type { Cached, StatusResponse } from '../../../shared/types';
import { $ } from '../lib/dom';
import { api } from '../lib/api';

type Source = 'usgs' | 'nasa' | 'eonet';
const health: Record<Source, { ok: boolean; stale?: boolean; at: number } | null> = { usgs: null, nasa: null, eonet: null };
let jenusConfigured: boolean | null = null;

export function setHealth(name: Source, r: Cached<unknown> | null, failed = false): void {
  health[name] = failed || !r ? { ok: false, at: Date.now() } : { ok: true, stale: r.stale, at: new Date(r.fetchedAt).getTime() };
  renderHealth();
}

export async function loadStatus(): Promise<boolean | null> {
  try { jenusConfigured = (await api<StatusResponse>('/api/status')).providers.jenus; } catch { jenusConfigured = null; }
  renderHealth();
  return jenusConfigured;
}

export function renderHealth(): void {
  const keys = Object.keys(health) as Source[];
  const done = keys.filter((k) => health[k]);
  const good = done.filter((k) => health[k]!.ok && !health[k]!.stale).length;
  const pct = done.length ? Math.round((100 * good) / keys.length) : 0;

  $('#k-health').textContent = done.length ? pct + '%' : '–';
  $('#k-bar').style.width = pct + '%';
  $('#sys').textContent = !done.length ? 'Connecting' : pct === 100 ? 'All feeds up' : pct > 0 ? 'Partial outage' : 'Feeds down';
  $('#dot').className = 'dot ' + (pct === 100 ? 'ok' : pct > 0 ? 'stale' : done.length ? 'err' : '');

  for (const k of keys) {
    const h = health[k];
    if (!h) continue;
    $('#h-' + k).className = 'dot ' + (h.ok ? (h.stale ? 'stale' : 'ok') : 'err');
    $('#t-' + k).textContent = h.ok ? (h.stale ? 'stale · ' : '') + new Date(h.at).toISOString().slice(11, 16) + ' utc' : 'unavailable';
  }
  const row = (label: string, cls: string) => `<div class="flex items-center gap-2"><i class="dot ${cls}"></i> ${label.toLowerCase()}</div>`;
  $('#conn').innerHTML =
    keys.map((k) => row(k.toUpperCase(), health[k]?.ok ? (health[k]!.stale ? 'stale' : 'ok') : health[k] ? 'err' : '')).join('') +
    row('JENUS (Gemini)', jenusConfigured === null ? '' : jenusConfigured ? 'ok' : 'err') +
    (jenusConfigured === false ? '<div class="mt-1 text-[11px] text-warn">Set GEMINI_API_KEY on the server to enable Jenus.</div>' : '');
}
