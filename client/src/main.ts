import './styles.css';
import { BRAND } from './config/branding';
import { $, $$, esc } from './lib/dom';
import { hydrateIcons } from './lib/icons';
import { state } from './state';
import * as globe from './globe';
import { initViews, onViewChange } from './ui/views';
import { loadStatus, renderHealth } from './ui/health';
import { initQuakes, loadQuakes, resizeChart } from './ui/quakes';
import { initNasa, loadEonet, loadNasa } from './ui/nasa';
import { initJenus, setJenusBadge } from './ui/jenus';
import { initCountries, refreshCountryQuakes } from './ui/countries';
import { initSearch } from './ui/search';
import { initExport } from './ui/export';

function applyBranding(): void {
  document.title = `${BRAND.nameParts.join('')} — ${BRAND.product.charAt(0) + BRAND.product.slice(1).toLowerCase()}`;
  $('#brand').innerHTML = `${esc(BRAND.nameParts[0])}<span class="text-accent">${esc(BRAND.nameParts[1])}</span>`;
  document.documentElement.style.setProperty('--agent', JSON.stringify(BRAND.agentName.toLowerCase()));
  $('#brand-sub').textContent = BRAND.product;
  $('#tagline').textContent = BRAND.tagline;
  ($('#search') as HTMLInputElement).placeholder = BRAND.searchPlaceholder;
  $$('.agent-name').forEach((el) => { el.textContent = el.tagName === 'SPAN' && el.closest('#side') ? `${BRAND.agentName} AI` : BRAND.agentName; });
  $('#agent-sub').textContent = BRAND.agentSubtitle;
  ($('#q') as HTMLInputElement).placeholder = `ask ${BRAND.agentName.toLowerCase()}…`;
}

function initClock(): void {
  const tick = () => {
    const d = new Date();
    $('#clock').innerHTML = `<span class="text-mute">${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</span> <span class="text-fg">${d.toISOString().slice(11, 19)}</span><span class="text-dim"> UTC</span>`;
  };
  tick();
  setInterval(tick, 1000);
}

function initGlobeControls(): void {
  const spin = $('#spin');
  const sync = (on: boolean) => spin.classList.toggle('on', on);
  globe.rotation.onChange = sync;
  spin.onclick = () => globe.setSpin(!globe.rotation.enabled);
  $('#zin').onclick = () => globe.zoomIn();
  $('#zout').onclick = () => globe.zoomOut();
  $('#locate').onclick = () => globe.locateMe();

  const speed = $('#rotspeed') as HTMLInputElement;
  speed.value = String(globe.rotation.speed);
  $('#rotspeed-v').textContent = speed.value;
  speed.oninput = () => { globe.rotation.speed = +speed.value; $('#rotspeed-v').textContent = speed.value; globe.setSpin(+speed.value > 0); };
}

let timers: number[] = [];
function schedule(): void {
  timers.forEach(clearInterval);
  timers = [
    window.setInterval(() => void loadQuakes().then(refreshCountryQuakes), state.refreshMs),
    window.setInterval(() => void loadEonet(), Math.max(state.refreshMs, 600_000)),
  ];
}

hydrateIcons();
applyBranding();
initClock();
initViews();
onViewChange(() => { globe.resize(); resizeChart(); });
globe.initGlobe('map');
initGlobeControls();
initQuakes();
initNasa();
initJenus();
initCountries();
initSearch();
initExport();

$('#refresh').onchange = (e) => { state.refreshMs = +(e.target as HTMLSelectElement).value; schedule(); };
window.addEventListener('resize', () => globe.resize());
renderHealth();
void loadStatus().then(setJenusBadge);
void loadQuakes().then(refreshCountryQuakes);
void loadNasa();
void loadEonet();
schedule();
