import type { Cached, CountryInfo, WeatherNow } from '../../../shared/types';
import { BRAND, countryPrompts } from '../config/branding';
import { $, compact, esc, flagEmoji, setVisible, toast } from '../lib/dom';
import { ApiError, api } from '../lib/api';
import { countryQuakes, state } from '../state';
import * as globe from '../globe';
import { askJenus, setPrompts } from './jenus';
import { isPanelVisible, setView } from './views';

const row = (label: string, v: string, id = '') =>
  `<div class="flex items-baseline justify-between gap-4 border-b border-line py-1"><dt class="cell-label shrink-0">${label}</dt><dd ${id ? `id="${id}"` : ''} class="min-w-0 text-right text-[12px] text-fg ${id ? '' : 'truncate'}" ${id ? '' : `title="${esc(v)}"`}>${esc(v)}</dd></div>`;

function quakeLine(): string {
  const list = countryQuakes();
  if (!list.length) return 'No earthquakes in the current feed.';
  const max = Math.max(...list.map((f) => f.properties.mag ?? 0));
  return `${list.length} in feed · strongest M${max.toFixed(1)}`;
}

/** Refresh the quake line (call after the quake feed reloads). */
export function refreshCountryQuakes(): void {
  if (state.country) $('#cc-quakes').textContent = quakeLine();
}

function renderCard(c: CountryInfo): void {
  const card = $('#country-card');
  card.innerHTML = `
    <div class="flex items-start gap-3">
      ${c.flagPng ? `<img src="${esc(c.flagPng)}" alt="" class="h-7 w-10 shrink-0 border border-line-strong object-cover">` : `<span class="text-3xl">${flagEmoji(c.code)}</span>`}
      <div class="min-w-0 flex-1">
        <div class="truncate font-serif text-[19px] font-semibold leading-tight tracking-tight text-fg">${esc(c.name)}</div>
        <div class="truncate font-mono text-[10.5px] text-mute">${esc([c.region, c.capital && 'Capital: ' + c.capital].filter(Boolean).join(' · '))}</div>
      </div>
      <button class="btn-icon !size-7" data-act="clear-country" aria-label="Clear country"><svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
    </div>
    <dl>
      ${row('Population', c.population ? compact.format(c.population) : '–')}
      ${row('Area', c.area ? compact.format(c.area) + ' km²' : '–')}
      ${row('Languages', c.languages.slice(0, 3).join(', ') || '–')}
      ${row('Currency', c.currencies[0] ?? '–')}
      ${row('Weather' + (c.capital ? ' · ' + c.capital : ''), 'Loading…', 'cc-weather')}
      ${row('Quakes', quakeLine(), 'cc-quakes')}
    </dl>
    <button class="btn btn-primary w-full" data-act="ask-country">Ask ${esc(BRAND.agentName)} about ${esc(c.name)} →</button>`;
  setVisible(card, true);
}

async function loadWeather(c: CountryInfo): Promise<void> {
  const el = $('#cc-weather');
  try {
    const qs = c.capital ? `place=${encodeURIComponent(c.capital)}&cc=${encodeURIComponent(c.code)}` : `lat=${c.lat}&lon=${c.lon}`;
    const w = (await api<Cached<WeatherNow>>('/api/weather?' + qs)).data;
    if (state.country?.code !== c.code) return; // user moved on
    el.textContent = `${Math.round(w.temperatureC)}°C · ${w.condition} · wind ${Math.round(w.windKmh)} km/h`;
  } catch {
    if (state.country?.code === c.code) el.textContent = 'Weather unavailable.';
  }
}

export async function selectCountry(ref: { code?: string; q?: string }): Promise<void> {
  const qs = ref.code ? `code=${encodeURIComponent(ref.code)}` : `q=${encodeURIComponent(ref.q ?? '')}`;
  try {
    const c = (await api<Cached<CountryInfo>>('/api/country?' + qs)).data;
    state.country = c;
    if (!isPanelVisible('globe')) setView('map');
    globe.flyToCountry(c);
    renderCard(c);
    setPrompts(countryPrompts(c.name, c.capital));
    void loadWeather(c);
  } catch (e) {
    toast(e instanceof ApiError && e.status === 404 ? `No country found for “${ref.q ?? ref.code}”` : 'Country search failed. Try again.');
  }
}

export function clearCountry(): void {
  state.country = null;
  setVisible($('#country-card'), false);
  globe.clearCountry();
  setPrompts(BRAND.suggestedPrompts);
}

export function initCountries(): void {
  $('#country-card').addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'clear-country') clearCountry();
    if (act === 'ask-country' && state.country) void askJenus(`Give me a live briefing on ${state.country.name}: earthquakes nearby, natural events, and weather in ${state.country.capital ?? 'the country'}.`);
  });
}
