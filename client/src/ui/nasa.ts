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
  const stat = (label: string, v: string) => `<div class="rounded-lg border border-line/60 bg-[#06142c] px-2 py-1.5"><small class="block text-[10px] text-mute">${label}</small><b class="text-base text-fg">${v}</b></div>`;
  $('#neo').innerHTML =
    `<div class="mb-2 grid grid-cols-3 gap-1.5">${stat('Tracked', String(state.neo.length))}${stat('Hazardous', String(haz))}${stat('Closest', closest.miss_ld.toFixed(1) + ' LD')}</div>` +
    `<div class="space-y-1">${list.slice(0, 14).map((o: NeoObject) => `<div class="flex items-center gap-1.5 text-xs text-fg">${o.hazardous ? '<span class="text-warn">⚠</span>' : '<span class="text-mute">•</span>'}<span class="truncate">${esc(o.name)}</span><small class="ml-auto shrink-0 text-mute">${o.diameter_m}m · ${o.miss_ld.toFixed(1)} LD · ${o.speed_kms} km/s</small></div>`).join('') || '<span class="text-mute">No objects match.</span>'}</div>` +
    '<p class="mt-2 text-[10px] text-mute">1 LD = Earth–Moon distance. Source: NASA NeoWs</p>';
}

// ---------- APOD (Image of the Day) ----------
function openLightbox(a: Apod): void {
  const img = $('#lb-img') as HTMLImageElement;
  const isImg = a.media_type === 'image';
  img.src = isImg ? (a.hdurl ?? a.url) : (a.thumbnail_url ?? '');
  img.classList.toggle('hidden', !img.src);
  $('#lb-title').textContent = a.title;
  $('#lb-meta').textContent = `${a.date}${a.copyright ? ' · © ' + a.copyright.trim() : ''} · NASA APOD`;
  $('#lb-text').innerHTML = esc(a.explanation) + (isImg ? '' : `<br><a class="text-glow" href="${esc(a.url)}" target="_blank" rel="noopener">Open video ↗</a>`);
  setVisible($('#lightbox'), true);
}

function renderApod(a: Apod): void {
  const src = a.media_type === 'image' ? a.url : a.thumbnail_url;
  $('#apod').innerHTML = `
    <button class="group relative block size-full overflow-hidden text-left" data-act="apod-open" aria-label="Open image of the day">
      ${src ? `<img src="${esc(src)}" alt="${esc(a.title)}" class="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105" loading="lazy">` : '<div class="absolute inset-0 bg-[#06142c]"></div>'}
      <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#02050f] via-[#02050f]/80 to-transparent p-3 pt-10">
        <b class="line-clamp-2 text-sm text-white">${esc(a.title)}</b>
        <small class="text-mute">${esc(a.date)}${a.media_type === 'video' ? ' · video' : ''} · click to expand</small>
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
  $('#eo').innerHTML = `<img src="${url}" alt="NASA GIBS MODIS true colour ${d}" class="mx-auto max-h-full w-full rounded-lg object-contain" loading="lazy" id="eo-img"><p class="mt-2 text-[11px] text-mute">Global true-colour view · ${d} · NASA GIBS / MODIS Terra</p>`;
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
