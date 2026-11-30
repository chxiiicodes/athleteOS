import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, chip, emptyState, openSheet, toast, haptic, navigate } from '../ui.js';

export const spark = (vals, { w = 300, h = 56 } = {}) => {
  if (vals.length < 2) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals), sp = mx - mn || 1;
  const pts = vals.map((v, i) => [4 + (i * (w - 8)) / (vals.length - 1), h - 6 - ((v - mn) / sp) * (h - 12)]);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="var(--primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}"/>${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3}" fill="var(--primary)"/>`).join('')}</svg>`;
};
const arrow = (t) => (t === 'up' ? `<span class="pill ok">↗ progresse</span>` : t === 'down' ? `<span class="pill warn">↘ recule</span>` : t === 'flat' ? `<span class="pill mute">→ stable</span>` : '');

export function testsScreen() {
  return {
    nav: true, cls: '',
    render() {
      const ts = L.tests();
      return `<div class="top rise"><h1 class="title">Tests</h1><button class="icon-btn solid" data-act="newTest" aria-label="Nouveau test">${I.plus}</button></div>
        <p class="sub rise" style="--i:1">Mesure-toi toujours dans les mêmes conditions pour comparer.</p>
        <section class="card flat rise" style="--i:2;margin-top:12px">${ts.map((t) => { const s = L.testStats(t);
          return `<a class="row" href="#/test/${t.id}" style="min-height:72px"><span class="grow"><span class="t" style="display:block">${esc(t.name)}</span><span class="d" style="display:block">${s.n ? 'Dernier ' + D.fmtValue(s.last, t.unit) + ' · record ' + D.fmtValue(s.best, t.unit) : 'Pas encore mesuré'}</span></span>${arrow(s.trend)}${I.chev}</a>`; }).join('') || emptyState({ text: 'Aucun test.' })}</section>
        <a class="btn sec rise" style="--i:3;margin-top:14px" href="#/goals">${I.target} Mes objectifs</a>`;
    },
    actions: { newTest: () => openTestSheet() },
  };
}

export function testScreen(id) {
  return {
    nav: true, cls: '',
    render() {
      const t = store.get('tests', id); if (!t) return `<div class="err-banner">Test introuvable. <a class="link" href="#/tests">Retour</a></div>`;
      const s = L.testStats(t); const res = L.resultsOf(id).slice().reverse();
      const tile = (k, v, sub = '') => `<div class="tile"><div class="k">${k}</div><div class="v num">${v}</div><div class="s">${sub}</div></div>`;
      return `<div class="top rise"><a href="#/tests" class="icon-btn" aria-label="Retour">${I.back}</a><h1 class="title" style="flex:1;font-size:26px;text-align:center">${esc(t.name)}</h1>${t.custom ? `<button class="icon-btn" data-act="delTest" aria-label="Supprimer le test">${I.trash}</button>` : '<div style="width:48px"></div>'}</div>
      <p class="sub rise" style="--i:1;font-size:14px">${esc(t.protocol || 'Protocole libre.')} · ${t.best === 'lower' ? 'plus bas = mieux' : 'plus haut = mieux'}</p>
      <div class="tiles rise" style="--i:2">${tile('Record', s.n ? D.fmtValue(s.best, t.unit) : '—')}${tile('Dernier', s.n ? D.fmtValue(s.last, t.unit) : '—')}${tile('Moyenne', s.n ? D.fmtValue(s.mean, t.unit) : '—', s.sd != null ? '± ' + D.fmtValue(s.sd, t.unit) : '')}</div>
      <section class="card rise" style="--i:3;margin-top:12px"><div style="display:flex;justify-content:space-between;align-items:center"><b>Évolution</b>${arrow(s.trend)}</div>
        ${s.n >= D.MIN_TREND ? `<div style="margin-top:10px">${spark(s.series.map((x) => x.value))}</div>` : `<p class="small" style="margin-top:8px">Tendance disponible dès ${D.MIN_TREND} mesures (${s.n}/${D.MIN_TREND}).</p>`}</section>
      <button class="btn rise" style="--i:4;margin-top:14px" data-act="add">${I.plus} Nouveau résultat</button>
      <div class="lbl" style="margin-top:18px">Historique</div>
      ${res.length ? `<section class="card flat">${res.map((r) => `<div class="row" style="min-height:60px"><span class="grow"><span class="t" style="display:block">${D.fmtValue(r.value, t.unit)}</span><span class="d" style="display:block">${D.fmtDayShort(r.at)}${r.cond?.hour ? ' · ' + r.cond.hour : ''}${r.cond?.fatigue ? ' · fatigue ' + r.cond.fatigue + '/5' : ''}${r.cond?.surface ? ' · ' + esc(r.cond.surface) : ''}</span></span><button class="icon-btn" data-act="delRes" data-id="${r.id}" aria-label="Supprimer ce résultat">${I.trash}</button></div>`).join('')}</section>` : `<div class="card">${emptyState({ icon: I.chart, text: 'Aucune mesure pour ce test.' })}</div>`}`;
    },
    actions: {
      add: () => openResultSheet(store.get('tests', id)),
      delRes: (el) => L.removeWithUndo('result', el.dataset.id, 'Résultat supprimé'),
      delTest: () => { const t = store.get('tests', id); const { restore } = store.cascade('test', id); navigate('#/tests'); toast('Test supprimé', { undo: restore }); },
    },
  };
}

export function openResultSheet(t, { onSaved } = {}) {
  const hour = (() => { const d = new Date(); return d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0'); })();
  const st = { raw: '', fatigue: 3, surface: store.getSetting('lastSurface', 'Intérieur') };
  const unitHint = t.unit === 'min:s' ? 'min:s (ex. 4:12)' : t.unit;
  const body = () => `<h2>${esc(t.name)}</h2><div class="lbl">Résultat · ${esc(unitHint)}</div><input class="field" data-f="raw" autofocus inputmode="${t.unit === 'min:s' ? 'text' : 'decimal'}" placeholder="${t.unit === 'min:s' ? '4:12' : '0'}" value="${esc(st.raw)}" style="font-size:34px;min-height:72px;font-family:var(--font-head);font-weight:700" aria-label="Résultat">
    <div class="lbl" style="margin-top:14px">Fatigue au moment du test</div><div class="scale" style="grid-template-columns:repeat(5,1fr)">${[1, 2, 3, 4, 5].map((n) => `<button class="${st.fatigue === n ? 'on' : ''}" data-act="fat" data-n="${n}" aria-pressed="${st.fatigue === n}">${n}</button>`).join('')}</div>
    <div class="lbl" style="margin-top:14px">Surface</div><div class="chips" style="flex-wrap:wrap">${['Intérieur', 'Extérieur', 'Piste', 'Salle'].map((s) => `<button class="chip${st.surface === s ? ' on' : ''}" data-act="surf" data-s="${s}" aria-pressed="${st.surface === s}">${s}</button>`).join('')}</div><p class="small" style="margin-top:10px">Heure : ${hour}</p>`;
  const ctl = openSheet(body(), { footer: `<button class="btn" data-act="ok">Enregistrer</button>`, actions: {
    fat: (el) => { st.fatigue = Number(el.dataset.n); haptic(8); redraw(); }, surf: (el) => { st.surface = el.dataset.s; redraw(); },
    ok: () => {
      const v = D.parseValue(st.raw, t.unit);
      if (v == null || v <= 0) { toast('Entre une valeur valide' + (t.unit === 'min:s' ? ' (ex. 4:12)' : '') + '.', { error: true, ms: 2500 }); return; }
      const rec = store.put('testResults', { testId: t.id, value: v, at: Date.now(), cond: { hour, fatigue: st.fatigue, surface: st.surface } });
      store.setSetting('lastSurface', st.surface); ctl.close();
      const s = D.testStats(L.resultsOf(t.id), t); toast(v === s.best && s.n > 1 ? 'Nouveau record !' : 'Résultat enregistré', { ms: 3000, undo: () => store.del('testResults', rec.id) }); onSaved?.();
    } } });
  const redraw = () => { ctl.setHTML(body()); };
  ctl.el.addEventListener('input', (e) => { if (e.target.dataset.f === 'raw') st.raw = e.target.value; });
}

export function openTestSheet() {
  const st = { name: '', unit: 'reps', best: 'higher', protocol: '' };
  const body = () => `<h2>Nouveau test</h2><input class="field" data-f="name" autofocus maxlength="40" placeholder="Nom (ex. Sprint 20 m)" style="margin-top:14px" aria-label="Nom">
    <div class="lbl">Unité</div><div class="chips scroll">${['reps', 'cm', 'kg', 's', 'min:s', 'réussis'].map((u) => `<button class="chip${st.unit === u ? ' on' : ''}" data-act="unit" data-u="${u}">${u === 'min:s' ? 'min:s' : u}</button>`).join('')}</div>
    <div class="lbl">Meilleur résultat</div><div class="seg"><button class="${st.best === 'higher' ? 'on' : ''}" data-act="best" data-b="higher">Plus haut</button><button class="${st.best === 'lower' ? 'on' : ''}" data-act="best" data-b="lower">Plus bas</button></div>
    <input class="field" data-f="protocol" maxlength="200" placeholder="Protocole (facultatif)" style="margin-top:12px" aria-label="Protocole">`;
  const ctl = openSheet(body(), { footer: `<button class="btn" data-act="ok">Créer le test</button>`, actions: {
    unit: (el) => { st.unit = el.dataset.u; sync(); }, best: (el) => { st.best = el.dataset.b; sync(); },
    ok: () => { if (!st.name.trim()) { toast('Donne un nom au test.', { error: true, ms: 2000 }); return; } const t = store.put('tests', { name: st.name.trim(), unit: st.unit, best: st.best, protocol: st.protocol.trim(), custom: true, order: 100 + store.all('tests').length }); ctl.close(); navigate('#/test/' + t.id); } } });
  const sync = () => { const n = ctl.el.querySelector('[data-f=name]').value, p = ctl.el.querySelector('[data-f=protocol]').value; ctl.setHTML(body()); ctl.el.querySelector('[data-f=name]').value = n; ctl.el.querySelector('[data-f=protocol]').value = p; };
  ctl.el.addEventListener('input', (e) => { const f = e.target.dataset.f; if (f) st[f] = e.target.value; });
}
