import { Chart, CategoryScale, Filler, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import type { Cached, QuakeCollection } from '../../../shared/types';
import { $, esc, hhmm, magColor } from '../lib/dom';
import { api } from '../lib/api';
import { FEED_LABEL, filteredQuakes, state } from '../state';
import * as globe from '../globe';
import { currentView, setView } from './views';
import { setHealth } from './health';

Chart.register(CategoryScale, Filler, LineController, LineElement, LinearScale, PointElement, Tooltip);
let chart: Chart<'line'> | undefined;

export const resizeChart = (): void => chart?.resize();

export function renderQuakes(): void {
  const list = filteredQuakes();
  const mags = list.map((f) => f.properties.mag ?? 0);

  $('#k-eq-l').textContent = `Earthquakes (${FEED_LABEL[state.feed] ?? state.feed})`;
  $('#k-eq').textContent = String(state.quakes.length);
  $('#k-sig').textContent = String(state.quakes.filter((f) => (f.properties.mag ?? 0) >= 6).length);
  $('#o-total').textContent = String(list.length);
  $('#o-max').textContent = mags.length ? Math.max(...mags).toFixed(1) : '–';

  const rows = list.slice().sort((a, b) => b.properties.time - a.properties.time).slice(0, 80);
  $('#quakes').innerHTML = rows.length
    ? rows.map((f) => `<button class="qrow" data-id="${esc(f.id)}"><span class="mag" style="background:${magColor(f.properties.mag)}">${(f.properties.mag ?? 0).toFixed(1)}</span><span class="truncate">${esc(f.properties.place)}</span><span class="text-mute">${Math.round(f.geometry.coordinates[2])} km</span><span class="text-mute">${hhmm(f.properties.time).slice(0, 5)}</span></button>`).join('')
    : '<div class="p-3 text-mute">No events match the current filters.</div>';

  // trend: max magnitude per hour over the last 24h; sparkline = event counts per hour
  const now = Date.now(), H = 24, mx = Array<number>(H).fill(0), cnt = Array<number>(H).fill(0);
  for (const f of state.quakes) {
    const i = H - 1 - Math.floor((now - f.properties.time) / 3_600_000);
    if (i >= 0 && i < H) { mx[i] = Math.max(mx[i], f.properties.mag ?? 0); cnt[i]++; }
  }
  const labels = mx.map((_, i) => (i === H - 1 ? 'Now' : `${H - 1 - i}h`));
  const data = { labels, datasets: [{ data: mx, borderColor: '#8BD17C', backgroundColor: 'rgba(139,209,124,.10)', fill: true, tension: 0, pointRadius: 0, borderWidth: 1.5 }] };
  if (chart) { chart.data = data; chart.update('none'); }
  else {
    chart = new Chart($('#chart') as HTMLCanvasElement, {
      type: 'line', data,
      options: {
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#161913', borderColor: '#3A4134', borderWidth: 1, cornerRadius: 3, displayColors: false,
            titleColor: '#868D7E', bodyColor: '#DADCCF', titleFont: { family: 'JetBrains Mono', size: 10 }, bodyFont: { family: 'JetBrains Mono', size: 11 },
            callbacks: { label: (c) => 'Max M' + (c.parsed.y ?? 0).toFixed(1) },
          },
        },
        scales: {
          x: { ticks: { color: '#868D7E', maxTicksLimit: 4, font: { family: 'JetBrains Mono', size: 10 } }, grid: { display: false }, border: { color: '#252A21' } },
          y: { beginAtZero: true, ticks: { color: '#868D7E', font: { family: 'JetBrains Mono', size: 10 } }, grid: { color: '#1B1F18' }, border: { display: false } },
        },
      },
    });
  }
  const top = Math.max(1, ...cnt);
  $('#spark').innerHTML = `<polyline fill="none" stroke="#E5534B" stroke-width="1.5" vector-effect="non-scaling-stroke" points="${cnt.map((c, i) => `${((i / (H - 1)) * 100).toFixed(1)},${(28 - (c / top) * 26).toFixed(1)}`).join(' ')}"/>`;

  globe.setQuakes(list);
}

export async function loadQuakes(): Promise<void> {
  try {
    const r = await api<Cached<QuakeCollection>>('/api/earthquakes?feed=' + state.feed);
    state.quakes = r.data.features;
    renderQuakes();
    setHealth('usgs', r);
    $('#o-time').textContent = hhmm(r.fetchedAt).slice(0, 5);
  } catch {
    setHealth('usgs', null, true);
  }
}

export function initQuakes(): void {
  $('#feed').onchange = (e) => { state.feed = (e.target as HTMLSelectElement).value; void loadQuakes(); };
  $('#minmag').oninput = (e) => {
    state.minmag = +(e.target as HTMLInputElement).value;
    $('#minmag-v').textContent = String(state.minmag);
    renderQuakes();
  };
  $('#quakes').addEventListener('click', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.qrow');
    const f = state.quakes.find((x) => x.id === row?.dataset.id);
    if (!f) return;
    if (currentView() === 'monitor') setView('map');
    globe.flyToCoords(f.geometry.coordinates[0], f.geometry.coordinates[1], 4.5);
    setTimeout(() => globe.showQuake(f), 700);
  });
}
