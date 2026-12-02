import maplibregl, { type ExpressionSpecification, type GeoJSONSource, type Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { CountryInfo, EonetEvent, QuakeFeature } from '../../shared/types';
import { BRAND } from './config/branding';
import { esc } from './lib/dom';

const mag: ExpressionSpecification = ['coalesce', ['get', 'mag'], 0];
const magColorExpr: ExpressionSpecification = ['step', mag, '#6A9BC4', 4, '#D7BE4A', 5, '#E3883A', 6, '#E5534B'];
const EMPTY = { type: 'FeatureCollection', features: [] } as const;

/** Auto-rotation state (slow, continuous, eastward). Pauses on interaction, popups, country focus. */
export const rotation = {
  enabled: true,
  speed: BRAND.rotationDegPerSec,
  resumeAt: 0,
  openPopups: 0,
  focusLock: false,
  onChange: (_enabled: boolean) => {},
};

let map: MapLibreMap;
let ready = false;
let pendingQuakes: QuakeFeature[] | null = null;
let pendingEonet: EonetEvent[] | null = null;

function popup(lngLat: [number, number], html: string): void {
  const p = new maplibregl.Popup({ maxWidth: '260px' }).setLngLat(lngLat).setHTML(html).addTo(map);
  rotation.openPopups++;
  p.on('close', () => { rotation.openPopups = Math.max(0, rotation.openPopups - 1); });
}

export function showQuake(f: QuakeFeature): void {
  const p = f.properties, c = f.geometry.coordinates;
  popup([c[0], c[1]],
    `<div class="pop"><b>M${(p.mag ?? 0).toFixed(1)}</b> ${esc(p.place)}<br><small>${new Date(p.time).toUTCString()}<br>depth ${c[2]} km</small><br>` +
    `<a href="${esc(p.url)}" target="_blank" rel="noopener">USGS details ↗</a></div>`);
}

export function initGlobe(container: string): void {
  map = new maplibregl.Map({
    container,
    style: BRAND.mapStyle,
    center: [70, 20],
    zoom: 1.7,
    attributionControl: { compact: true },
  });

  new ResizeObserver(() => map.resize()).observe(map.getContainer());

  map.on('style.load', () => {
    try { map.setProjection({ type: 'globe' }); } catch { /* older engines: stays flat */ }
    try {
      map.setSky({
        'sky-color': '#0B0C0A', 'horizon-color': '#2B3A28', 'fog-color': '#0B0C0A',
        'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.2,
        'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
      });
    } catch { /* sky not supported: skip */ }
  });

  map.on('load', () => {
    for (const id of ['country', 'quakes', 'eonet']) map.addSource(id, { type: 'geojson', data: EMPTY as never });

    map.addLayer({ id: 'country-fill', type: 'fill', source: 'country', paint: { 'fill-color': '#8BD17C', 'fill-opacity': 0.10 } });
    map.addLayer({ id: 'country-line', type: 'line', source: 'country', paint: { 'line-color': '#8BD17C', 'line-width': 1.5, 'line-opacity': 1 } });
    map.addLayer({ id: 'eonet', type: 'circle', source: 'eonet', paint: { 'circle-radius': 4.5, 'circle-color': '#8BD17C', 'circle-opacity': 0.9, 'circle-stroke-width': 1.5, 'circle-stroke-color': '#0B0C0A' } });
    map.addLayer({ id: 'quake-ring', type: 'circle', source: 'quakes', paint: {
      'circle-radius': ['interpolate', ['linear'], mag, 0, 7, 4, 15, 7, 32], 'circle-color': '#000000', 'circle-opacity': 0,
      'circle-stroke-width': 1, 'circle-stroke-color': magColorExpr, 'circle-stroke-opacity': 0.5 } });
    map.addLayer({ id: 'quakes', type: 'circle', source: 'quakes', paint: {
      'circle-radius': ['interpolate', ['linear'], mag, 0, 3, 3, 5, 5, 9, 7, 16], 'circle-color': magColorExpr,
      'circle-opacity': 0.95, 'circle-stroke-width': 1, 'circle-stroke-color': '#0B0C0A' } });

    map.on('click', 'quakes', (e) => { const f = e.features?.[0]; if (f) showQuake(f as unknown as QuakeFeature); });
    map.on('click', 'eonet', (e) => {
      const f = e.features?.[0]; if (!f) return;
      popup([e.lngLat.lng, e.lngLat.lat], `<b>${esc(f.properties?.title)}</b><br>${esc(f.properties?.cat)}<br><small>Source: NASA EONET</small>`);
    });
    for (const l of ['quakes', 'eonet']) {
      map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
    }

    ready = true;
    if (pendingQuakes) setQuakes(pendingQuakes);
    if (pendingEonet) setEonet(pendingEonet);
  });

  // any user-initiated move pauses auto-rotation for a few seconds
  const touch = (ms: number) => { rotation.resumeAt = performance.now() + ms; };
  for (const ev of ['mousedown', 'touchstart', 'wheel'] as const) map.getCanvas().addEventListener(ev, () => touch(5000), { passive: true });
  map.on('moveend', (e) => { if (e.originalEvent) touch(3000); });

  startRotation();
}

function startRotation(): void {
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!ready || !rotation.enabled || rotation.focusLock || rotation.openPopups > 0 || document.hidden || now < rotation.resumeAt) return;
    if (map.isMoving() || map.getZoom() > 3.5) return;
    const c = map.getCenter();
    let lng = c.lng + rotation.speed * dt;
    if (lng > 180) lng -= 360;
    map.setCenter([lng, c.lat]);
  };
  requestAnimationFrame(frame);
}

export function setSpin(on: boolean): void {
  rotation.enabled = on;
  rotation.onChange(on);
}

export function setQuakes(features: QuakeFeature[]): void {
  if (!ready) { pendingQuakes = features; return; }
  (map.getSource('quakes') as GeoJSONSource).setData({ type: 'FeatureCollection', features: features as never });
}

export function setEonet(events: EonetEvent[]): void {
  if (!ready) { pendingEonet = events; return; }
  const features = events.flatMap((e) => {
    const g = e.geometry.at(-1);
    if (!g || g.type !== 'Point') return [];
    return [{ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: g.coordinates as [number, number] }, properties: { title: e.title, cat: e.categories[0]?.title ?? '' } }];
  });
  (map.getSource('eonet') as GeoJSONSource).setData({ type: 'FeatureCollection', features });
}

export const resize = (): void => { if (map) map.resize(); };
export const zoomIn = (): void => { map.zoomIn(); };
export const zoomOut = (): void => { map.zoomOut(); };

export function flyToCoords(lon: number, lat: number, zoom = 4.5): void {
  rotation.focusLock = true;
  map.flyTo({ center: [lon, lat], zoom, speed: 0.9, essential: true });
}

/** Zoom so the country's bbox fills ~60% of the viewport. */
function zoomForBbox([w, s, e, n]: CountryInfo['bbox']): number {
  const el = map.getContainer();
  const cosLat = Math.max(0.2, Math.cos((((s + n) / 2) * Math.PI) / 180));
  const dLon = Math.max(0.05, Math.abs(e - w));
  const dLat = Math.max(0.05, Math.abs(n - s));
  const zx = Math.log2((0.6 * el.clientWidth * 360) / (512 * dLon));
  const zy = Math.log2((0.6 * el.clientHeight * 360 * cosLat) / (512 * dLat));
  return Math.min(6.2, Math.max(1.6, Math.min(zx, zy)));
}

export function flyToCountry(c: CountryInfo): void {
  rotation.focusLock = true;
  const src = map.getSource('country') as GeoJSONSource | undefined;
  src?.setData(c.geometry
    ? ({ type: 'Feature', geometry: c.geometry, properties: { name: c.name } } as never)
    : (EMPTY as never));
  map.flyTo({ center: [c.lon, c.lat], zoom: zoomForBbox(c.bbox), speed: 0.8, curve: 1.5, essential: true });
}

export function clearCountry(): void {
  (map.getSource('country') as GeoJSONSource | undefined)?.setData(EMPTY as never);
  rotation.focusLock = false;
  rotation.resumeAt = performance.now() + 1500;
  map.flyTo({ zoom: 1.7, speed: 0.8, essential: true });
}

export function locateMe(): void {
  navigator.geolocation?.getCurrentPosition((p) => flyToCoords(p.coords.longitude, p.coords.latitude, 4));
}
