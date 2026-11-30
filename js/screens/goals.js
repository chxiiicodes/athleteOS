import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, emptyState, openSheet, toast } from '../ui.js';
import { goalName } from './home.js';

export function goalsScreen() {
  return {
    nav: false, cls: 'nonav',
    render() {
      const gs = L.goals(); const now = Date.now();
      const card = (g) => { const t = store.get('tests', g.testId); const cur = L.goalCurrent(g, now); const reached = cur != null && D.goalReached(g, cur); const p = cur == null ? 0 : D.goalProgress(g, cur);
        const left = g.deadline ? D.dayDiff(now, g.deadline) : null;
        return `<div class="card" style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(goalName(g, t))}</b>${reached ? '<span class="pill ok">Atteint</span>' : g.status !== 'active' ? '<span class="pill mute">' + (g.status === 'done' ? 'Terminé' : 'Abandonné') + '</span>' : ''}</div>
          <div class="bar-track" style="margin-top:10px"><div class="bar-fill" style="width:${D.pct(p)}%"></div></div>
          <div class="small" style="margin-top:8px">${cur == null ? 'Pas encore de mesure' : 'Actuel ' + (g.kind === 'shots' ? cur + ' %' : D.fmtValue(cur, t?.unit))} · départ ${g.kind === 'shots' ? g.start + ' %' : D.fmtValue(g.start, t?.unit)}${left != null ? ' · ' + (left < 0 ? 'échéance dépassée' : left === 0 ? 'échéance aujourd’hui' : left + ' j restants') : ''}</div>${g.reason ? `<div class="small" style="margin-top:4px">Pourquoi : ${esc(g.reason)}</div>` : ''}
          <div style="display:flex;gap:8px;margin-top:10px">${g.status === 'active' ? `<button class="chip" data-act="done" data-id="${g.id}">Terminer</button>` : ''}<button class="chip" data-act="del" data-id="${g.id}">Supprimer</button></div></div>`; };
      return `<div class="top rise"><a href="#/home" class="icon-btn" aria-label="Retour">${I.back}</a><h1 class="title" style="flex:1;font-size:26px;text-align:center">Objectifs</h1><button class="icon-btn solid" data-act="new" aria-label="Nouvel objectif">${I.plus}</button></div>
      <div class="rise" style="--i:1">${gs.length ? gs.map(card).join('') : `<div class="card" style="margin-top:14px">${emptyState({ icon: I.target, text: 'Choisis un test ou un type de tir, une cible et une échéance.', action: 'new', label: 'Nouvel objectif' })}</div>`}</div>`;
    },
    actions: {
      new: () => openGoalSheet(),
      done: (el) => { store.put('goals', { ...store.get('goals', el.dataset.id), status: 'done' }); },
      del: (el) => L.removeWithUndo('goal', el.dataset.id, 'Objectif supprimé'),
    },
  };
}

function openGoalSheet() {
  const tests = L.tests();
  const st = { kind: 'test', testId: tests[0]?.id, shotType: 'lf', target: '', reason: '', deadline: '' };
  const body = () => { const t = store.get('tests', st.testId); return `<h2>Nouvel objectif</h2><div class="seg" style="margin-top:12px"><button class="${st.kind === 'test' ? 'on' : ''}" data-act="kind" data-k="test">Test</button><button class="${st.kind === 'shots' ? 'on' : ''}" data-act="kind" data-k="shots">Tirs</button></div>
    ${st.kind === 'test' ? `<div class="lbl">Test</div><div class="chips scroll">${tests.map((x) => `<button class="chip${st.testId === x.id ? ' on' : ''}" data-act="tid" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>`
      : `<div class="lbl">Type de tir</div><div class="chips scroll">${D.SHOT_TYPES.map(([k, l]) => `<button class="chip${st.shotType === k ? ' on' : ''}" data-act="stype" data-k="${k}">${l}</button>`).join('')}</div>`}
    <div class="opt"><div><div class="lbl">Cible ${st.kind === 'shots' ? '(%)' : '(' + esc(t?.unit || '') + ')'}</div><input class="field" data-f="target" inputmode="${t?.unit === 'min:s' && st.kind === 'test' ? 'text' : 'decimal'}" value="${esc(st.target)}" placeholder="${st.kind === 'test' && t?.unit === 'min:s' ? '4:00' : '0'}"></div>
      <div><div class="lbl">Échéance</div><input class="field" type="date" data-f="deadline" value="${st.deadline}"></div></div>
    <input class="field" data-f="reason" maxlength="100" placeholder="Pourquoi cet objectif ? (facultatif)" style="margin-top:12px" value="${esc(st.reason)}">`; };
  const ctl = openSheet(body(), { footer: `<button class="btn" data-act="ok">Créer l’objectif</button>`, actions: {
    kind: (el) => { st.kind = el.dataset.k; st.target = ''; redraw(); }, tid: (el) => { st.testId = el.dataset.id; st.target = ''; redraw(); }, stype: (el) => { st.shotType = el.dataset.k; redraw(); },
    ok: () => {
      let g;
      if (st.kind === 'shots') {
        const target = Number(String(st.target).replace(',', '.'));
        if (!(target > 0 && target <= 100)) { toast('Cible entre 1 et 100 %.', { error: true, ms: 2500 }); return; }
        const cur = L.goalCurrent({ kind: 'shots', shotType: st.shotType });
        g = { kind: 'shots', shotType: st.shotType, start: cur ?? 0, target: Math.round(target) };
      } else {
        const t = store.get('tests', st.testId); const target = D.parseValue(st.target, t?.unit);
        if (!t || target == null || target <= 0) { toast('Entre une cible valide.', { error: true, ms: 2500 }); return; }
        const cur = D.testStats(L.resultsOf(t.id), t).best;
        if (cur == null) { toast('Fais d’abord une mesure de ce test : elle sert de point de départ.', { error: true, ms: 3500 }); return; }
        if (cur === target) { toast('La cible est déjà ton record.', { error: true, ms: 2500 }); return; }
        g = { kind: 'test', testId: t.id, start: cur, target };
      }
      const dl = st.deadline ? new Date(st.deadline + 'T23:59').getTime() : null;
      store.put('goals', { ...g, deadline: dl, status: 'active', reason: st.reason.trim() }); ctl.close(); toast('Objectif créé', { ms: 2500 });
    } } });
  const redraw = () => { ctl.setHTML(body()); };
  ctl.el.addEventListener('input', (e) => { const f = e.target.dataset.f; if (f) st[f] = e.target.value; });
}
