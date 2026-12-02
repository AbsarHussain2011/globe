import { $, $$, setVisible } from '../lib/dom';

// Which panels each sidebar view shows. Panel names match data-panel="..." in index.html.
export const VIEWS: Record<string, string[]> = {
  overview: ['globe', 'trend', 'events', 'apod', 'neo', 'jenus'],
  map: ['globe'],
  monitor: ['trend', 'events'],
  space: ['apod', 'neo'],
  eo: ['eo'],
  ai: ['jenus'],
  reports: ['reports'],
  settings: ['settings'],
};
const CENTER_PANELS = ['globe', 'trend', 'events', 'apod', 'neo', 'eo', 'reports', 'settings'];
const BOTTOM_PANELS = ['trend', 'events', 'apod', 'neo'];

let current = 'overview';
let hook: () => void = () => {};
export const onViewChange = (fn: () => void): void => { hook = fn; };
export const currentView = (): string => current;
export const isPanelVisible = (name: string): boolean => (VIEWS[current] ?? []).includes(name);

export function setView(view: string): void {
  if (!VIEWS[view]) return;
  current = view;
  const shown = VIEWS[view];

  $$('[data-panel]').forEach((el) => setVisible(el, shown.includes(el.dataset.panel ?? '')));
  $$('#side [data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));

  const bottom = $('#bottom');
  const bottomVisible = BOTTOM_PANELS.some((p) => shown.includes(p));
  const globeVisible = shown.includes('globe');
  setVisible(bottom, bottomVisible);
  // when the globe is hidden the bottom row fills the whole centre column
  bottom.classList.toggle('flex-1', !globeVisible);
  bottom.classList.toggle('h-[clamp(190px,29vh,300px)]', globeVisible);
  bottom.classList.toggle('shrink-0', globeVisible);

  setVisible($('#center'), CENTER_PANELS.some((p) => shown.includes(p)));
  // Jenus takes the full width when it is the only thing on screen
  const aiOnly = view === 'ai';
  $('#jenus').classList.toggle('flex-1', aiOnly);
  $('#jenus').classList.toggle('w-[360px]', !aiOnly);

  requestAnimationFrame(() => hook());
}

export function initViews(): void {
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-view]');
    if (b?.dataset.view) setView(b.dataset.view);
  });
  setView('overview');
}
