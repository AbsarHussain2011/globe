export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T => root.querySelector<T>(sel)!;
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T[] => [...root.querySelectorAll<T>(sel)];

export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

export const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
export const hhmm = (t: number | string): string => new Date(t).toISOString().slice(11, 16) + ' UTC';
export const magColor = (m: number | null): string => ((m ?? 0) >= 6 ? '#ff4d5e' : (m ?? 0) >= 5 ? '#ff9a2e' : (m ?? 0) >= 4 ? '#ffd93d' : '#3ea6ff');

export const flagEmoji = (cc?: string): string =>
  cc && /^[A-Za-z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '🌐';

export const setVisible = (el: HTMLElement, visible: boolean): void => {
  el.classList.toggle('hidden', !visible);
};

let toastTimer: number | undefined;
export function toast(msg: string, ms = 3200): void {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.add('hidden'), ms);
}
