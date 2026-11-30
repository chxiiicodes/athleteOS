import * as store from './db.js';
import * as L from './logic.js';
import { $, bind, I, runRings, closeAllSheets, navigate, haptic, toast } from './ui.js';
import { applyTheme } from './theme.js';
import { nameScreen, showWelcome } from './screens/welcome.js';
import { homeScreen } from './screens/home.js';
import { shotsScreen } from './screens/shots.js';
import { trainingScreen } from './screens/training.js';
import { checkinScreen } from './screens/checkin.js';
import { testsScreen, testScreen } from './screens/tests.js';
import { recoveryScreen } from './screens/recovery.js';
import { goalsScreen } from './screens/goals.js';
import { statsScreen } from './screens/stats.js';
import { settingsScreen } from './screens/settings.js';
import { openStartSheet } from './screens/session.js';

const host = $('#app');
let nav = null, active = null, unsub = null, booted = false;

const ROUTES = {
  home: [() => homeScreen(), 'home'], training: [() => trainingScreen(), 'training'], shots: [() => shotsScreen(), ''], checkin: [() => checkinScreen(), ''],
  tests: [() => testsScreen(), 'tests'], test: [(id) => testScreen(id), 'tests'], recovery: [() => recoveryScreen(), 'recovery'],
  goals: [() => goalsScreen(), ''], stats: [() => statsScreen(), ''], settings: [() => settingsScreen(), ''],
};

function buildNav() {
  nav = document.createElement('nav');
  nav.className = 'nav hide'; nav.setAttribute('aria-label', 'Navigation principale');
  nav.innerHTML = `<a href="#/home" data-t="home">${I.home}Accueil</a><a href="#/training" data-t="training">${I.list}Training</a>
    <button class="go" data-go aria-label="Démarrer">${I.play}</button>
    <a href="#/tests" data-t="tests">${I.chart}Tests</a><a href="#/recovery" data-t="recovery">${I.heart}Récup</a>`;
  nav.querySelector('[data-go]').addEventListener('click', startFlow);
  host.appendChild(nav);
}

function startFlow() {
  haptic(20);
  const open = L.openSeries();
  if (open && open.seq.length) return navigate('#/shots');
  openStartSheet();
}

function teardown() {
  if (!active) return;
  try { active.cleanup?.(); } catch (e) { console.error(e); }
  active.unbind?.(); unsub?.(); active.el.remove(); active = null; unsub = null;
}

function mount(def, tab, { first = true } = {}) {
  teardown();
  const el = document.createElement('div');
  el.className = 'screen enter ' + (def.cls || '');
  const draw = (f) => {
    const sc = el.scrollTop;
    try { el.innerHTML = def.render(f); } catch (e) { console.error(e); el.innerHTML = `<div class="err-banner">Une erreur est survenue sur cet écran. <a class="link" href="#/home">Retour à l’accueil</a></div>`; }
    runRings(el, f); if (!f) { el.classList.add('noanim'); el.scrollTop = sc; }
  };
  draw(true);
  host.insertBefore(el, nav);
  const unbind = bind(el, def.actions || {});
  const rerender = () => { if (def.noRerender) return; const ae = document.activeElement; if (ae && el.contains(ae) && /INPUT|TEXTAREA/.test(ae.tagName) && ae.id !== 'q') return; draw(false); };
  unsub = store.subscribe(rerender);
  const onForced = () => draw(false);
  window.addEventListener('athleteos:rerender', onForced);
  let cleanup = def.setup?.(el, () => draw(false));
  active = { el, unbind, cleanup: () => { window.removeEventListener('athleteos:rerender', onForced); cleanup?.(); } };
  nav.classList.toggle('hide', def.nav === false);
  nav.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.dataset.t === tab));
  const go = nav.querySelector('[data-go]'); go.hidden = false;
}

function route() {
  if (!booted) return;
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  let name = parts[0] || 'home'; const arg = parts[1] ? decodeURIComponent(parts[1]) : null;
  if (!ROUTES[name]) name = 'home';
  const [factory, tab] = ROUTES[name];
  mount(factory(arg), tab);
}

async function boot() {
  buildNav();
  try { await store.init(); } catch (e) {
    console.error(e);
    host.innerHTML = `<div class="screen"><div class="err-banner"><b>Stockage indisponible.</b><br>AthleteOS a besoin du stockage du navigateur (IndexedDB). Désactive la navigation privée ou autorise le stockage, puis réessaie.</div><button class="btn" style="margin-top:16px" onclick="location.reload()">Réessayer</button></div>`;
    return;
  }
  L.seed();
  applyTheme(store.getSetting('theme', 'auto'));
  window.addEventListener('hashchange', route);
  const afterName = async () => {
    await showWelcome(host, { name: store.getSetting('name', ''), ready: () => store.flush() });
    booted = true;
    if (!location.hash || location.hash === '#/') location.replace('#/home');
    route();
  };
  if (!store.getSetting('name')) {
    booted = true;
    const def = nameScreen(async () => { teardown(); booted = false; location.replace('#/home'); await afterName(); });
    mount(def, ''); nav.classList.add('hide');
  } else await afterName();
}

// Service worker (hors ligne) : discret, jamais bloquant
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'nav') navigate(e.data.hash); });
}
window.addEventListener('error', (e) => console.error('[AthleteOS]', e.error || e.message));
window.addEventListener('unhandledrejection', (e) => console.error('[AthleteOS]', e.reason));
boot();
