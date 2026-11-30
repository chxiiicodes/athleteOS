import * as store from './db.js';
export const PREFS = [['auto', 'Auto'], ['arene', 'Arène'], ['terrain', 'Terrain']];
const mq = matchMedia('(prefers-color-scheme: dark)');
export const resolve = (pref) => (pref === 'arene' ? 'arene' : pref === 'terrain' ? 'terrain' : mq.matches ? 'arene' : 'terrain');
export function applyTheme(pref, animate = false) {
  const t = resolve(pref); const root = document.documentElement;
  try { localStorage.setItem('athleteos.theme', pref); } catch { /* optionnel */ }
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) { root.classList.add('theming'); setTimeout(() => root.classList.remove('theming'), 300); }
  root.dataset.skin = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'arene' ? '#12100E' : '#F7F4EE');
}
export const currentPref = () => store.getSetting('theme', 'auto');
mq.addEventListener?.('change', () => { if (currentPref() === 'auto') applyTheme('auto', true); });
