import type { Apod, Cached, EonetResponse, NeoObject } from '../../../shared/types';
import { $, esc, setVisible } from '../lib/dom';
import { api } from '../lib/api';
import { state } from '../state';
import * as globe from '../globe';
import { setHealth } from './health';

// ---------- NEO ----------
export function renderNeo(): void {
  const q = state.q.toLowerCase();
  const list = state.neo.filter((o) => !q || o.name.toLowerCase().includes(q));
  if (!state.neo.length) { $('#neo').textContent = 'No data.'; return; }
  const haz = state.neo.filter((o) => o.hazardous).length;
  const closest = state.neo.reduce((a, b) => (a.miss_ld < b.miss_ld ? a : b));
  const stat = (label: string, v: string) => `<div class="px-2.5 py-1.5"><small class="cell-label block">${label}</small><b class="font-mono text-[14px] font-medium text-fg">${v}</b></div>`;
  $('#neo').innerHTML =
    `<div class="mb-2.5 grid grid-cols-3 divide-x divide-line border border-line">${stat('Tracked', String(state.neo.length))}${stat('Hazardous', String(haz))}${stat('Closest', closest.miss_ld.toFixed(1) + ' LD')}</div>` +
    `<div>${list.slice(0, 14).map((o: NeoObject) => `<div class="flex items-center gap-2 border-b border-line/60 py-1 text-xs text-fg">${o.hazardous ? '<span class="w-2 text-center font-mono font-bold text-warn">!</span>' : '<span class="w-2 text-center text-dim">·</span>'}<span class="truncate">${esc(o.name)}</span><small class="ml-auto shrink-0 font-mono text-[10.5px] text-mute">${o.diameter_m}m · ${o.miss_ld.toFixed(1)} LD · ${o.speed_kms} km/s</small></div>`).join('') || '<span class="text-mute">No objects match.</span>'}</div>` +
    '<p class="mt-2 font-mono text-[10px] text-dim">1 LD = Earth–Moon distance · NASA NeoWs</p>';
}

// ---------- APOD (Image of the Day) ----------
function openLightbox(a: Apod): void {
  const img = $('#lb-img') as HTMLImageElement;
  const isImg = a.media_type === 'image';
  img.src = isImg ? (a.hdurl ?? a.url) : (a.thumbnail_url ?? '');
  img.classList.toggle('hidden', !img.src);
  $('#lb-title').textContent = a.title;
  $('#lb-meta').textContent = `${a.date}${a.copyright ? ' · © ' + a.copyright.trim() : ''} · NASA APOD`;
  $('#lb-text').innerHTML = esc(a.explanation) + (isImg ? '' : `<br><a class="text-accent underline" href="${esc(a.url)}" target="_blank" rel="noopener">Open video ↗</a>`);
  setVisible($('#lightbox'), true);
}

function renderApod(a: Apod): void {
  const src = a.media_type === 'image' ? a.url : a.thumbnail_url;
  $('#apod').innerHTML = `
    <button class="flex size-full flex-col text-left" data-act="apod-open" aria-label="Open image of the day">
      <div class="relative min-h-0 flex-1 bg-ink">
        ${src ? `<img src="${esc(src)}" alt="${esc(a.title)}" class="absolute inset-0 size-full object-cover" loading="lazy">` : ''}
      </div>
      <div class="shrink-0 border-t border-line bg-surface px-3 py-2">
        <b class="line-clamp-1 font-serif text-[15px] font-medium text-fg">${esc(a.title)}</b>
        <small class="font-mono text-[10px] text-mute">${esc(a.date)}${a.media_type === 'video' ? ' · video' : ''} · open</small>
      </div>
    </button>`;
}

async function loadApod(): Promise<Cached<unknown> | null> {
  try {
    const r = await api<Cached<Apod>>('/api/apod');
    state.apod = r.data;
    $('#k-apod').textContent = new Date(r.data.date + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    renderApod(r.data);
    return r;
  } catch (e) {
    $('#apod').innerHTML = `<div class="p-3 text-mute">Image unavailable: ${esc((e as Error).message)}</div>`;
    return null;
  }
}

export async function loadNasa(): Promise<void> {
  const [apod, neo] = await Promise.all([
    loadApod(),
    api<Cached<NeoObject[]>>('/api/neo').then(
      (r) => { state.neo = r.data; $('#k-neo').textContent = String(r.data.length); renderNeo(); return r; },
      (e: Error) => { $('#neo').textContent = 'NEO unavailable: ' + e.message; return null; },
    ),
  ]);
  const ok = apod && neo;
  setHealth('nasa', ok ? (apod.stale || neo.stale ? { ...apod, stale: true } : apod) : null, !ok);
}

// ---------- EONET ----------
export async function loadEonet(): Promise<void> {
  try {
    const r = await api<Cached<EonetResponse>>('/api/eonet');
    state.eonet = r.data.events ?? [];
    $('#k-eonet').textContent = String(state.eonet.length);
    globe.setEonet(state.eonet);
    setHealth('eonet', r);
  } catch {
    $('#k-eonet').textContent = '–';
    setHealth('eonet', null, true);
  }
}

// ---------- Earth observation: NASA GIBS true-colour imagery (no key), yesterday UTC ----------
export function renderEarthObservation(): void {
  const d = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const url = `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&STYLES=&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=1600&HEIGHT=800&FORMAT=image/jpeg&TIME=${d}`;
  $('#eo').innerHTML = `<img src="${url}" alt="NASA GIBS MODIS true colour ${d}" class="mx-auto max-h-full w-full border border-line object-contain" loading="lazy" id="eo-img"><p class="mt-2 font-mono text-[11px] text-mute">True-colour global composite · ${d} · NASA GIBS / MODIS Terra</p>`;
  ($('#eo-img') as HTMLImageElement).onerror = () => { $('#eo').innerHTML = '<span class="text-mute">Imagery unavailable right now.</span>'; };
}

export function initNasa(): void {
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-act="apod-open"]') && state.apod) openLightbox(state.apod);
    if (t.closest('#lb-close') || t.id === 'lightbox') setVisible($('#lightbox'), false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setVisible($('#lightbox'), false); });
  renderEarthObservation();
}
