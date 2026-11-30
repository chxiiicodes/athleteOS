import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, ring } from '../ui.js';
import { startPlan } from './plan.js';

const header = (name, now) => `<div class="top rise"><div><div class="small" style="font-size:14px">${D.fmtDayLong(now)}</div><h1 class="title" style="font-size:34px">${D.greeting(now)}, ${esc(name)}</h1></div><a href="#/settings" class="icon-btn" aria-label="Réglages">${I.user}</a></div>`;

export function nextTest(now) {
  let best = null;
  for (const t of L.tests()) {
    const r = L.resultsOf(t.id); const last = r[r.length - 1];
    const due = last ? D.addDays(last.at, 28) : null;
    if (!last) { if (!best) best = { t, due: null }; continue; }
    if (!best || (best.due !== null && due < best.due)) best = { t, due };
  }
  if (!best) return null;
  return { ...best, days: best.due === null ? null : D.dayDiff(now, best.due) };
}

export function homeScreen() {
  return {
    nav: true, cls: '',
    actions: { startPlan: (el) => startPlan(el.dataset.id) },
    render() {
      const now = Date.now(); const name = store.getSetting('name', '');
      const sess = L.sessions(); const series = L.doneSeries();
      const wk = D.weekStats(sess, now); const ref = D.loadReference(sess, now); const delta = D.loadDelta(sess, now);
      const goal = store.getSetting('weeklyGoal', 4);
      const today = D.dayKey(now); const w = L.wellnessOn(today);
      const open = L.openSeries();
      const sh = D.recentShots(series, now, 14);
      const nt = nextTest(now);
      const goals = L.activeGoals().slice(0, 3);
      const advice = D.painAdvice(L.pains(), now);
      const hasData = sess.length || series.length || L.wellnessList().length;
      return `${header(name, now)}
      ${open && open.seq.length ? `<a href="#/shots" class="card rise row" style="--i:0;margin-top:14px;background:var(--primary-grad);color:var(--on-primary);border:0"><b class="grow">Série de tirs en cours · ${D.shotCounts(open).made}/${D.shotCounts(open).att}</b><span>Reprendre</span></a>` : ''}
      ${w ? `<a href="#/checkin" class="card rise row" style="--i:1;margin-top:14px"><span class="grow"><span class="t" style="display:block">Check-in fait</span><span class="d" style="display:block">Sommeil ${D.fmtDur(w.sleep * 60).replace(' 00', '')} · fatigue ${D.FATIGUE_LABELS[w.fatigue].toLowerCase()} · courbatures ${D.SORENESS_LABELS[w.soreness].toLowerCase()}</span></span><span class="pill ok">OK</span></a>`
        : `<div class="card rise row" style="--i:1;margin-top:14px"><span class="grow"><span class="t" style="display:block">Check-in du jour</span><span class="d" style="display:block">10 secondes, 3 taps</span></span><a class="btn sm" href="#/checkin" style="width:auto;padding:0 20px">Commencer</a></div>`}
      <section class="hero rise" style="--i:2" aria-label="Charge de la semaine">
        ${ring({ size: 132, stroke: 14, pct: D.clamp01(wk.count / goal), label: wk.count + ' séances sur ' + goal, mid: `<div class="ring-pct" style="font-size:34px;font-family:var(--font-head)">${wk.count}/${goal}</div><div style="font-size:12px;color:var(--hero-fg2)">séances</div>` })}
        <div style="flex:1;min-width:0;position:relative"><div class="l1">Charge de la semaine</div><div class="big num" style="font-size:44px">${wk.load.toLocaleString('fr-FR')}</div>
          <div class="l2">${ref != null ? 'moyenne des 4 semaines : ' + ref.toLocaleString('fr-FR') : 'repère dispo après 4 semaines'}</div>
          ${delta != null ? `<div class="streak"><span class="pill">${delta > 0 ? '+' : ''}${delta} % · repère indicatif</span></div>` : ''}</div></section>
      <div class="tiles rise" style="--i:3;grid-template-columns:1fr 1fr">
        <a class="tile" href="#/stats" style="display:block"><div class="k">Tirs récents</div><div class="v num" style="font-size:34px;color:var(--pct)">${sh.att >= 10 ? Math.round(sh.pct * 100) + ' %' : '—'}</div><div class="s">${sh.att ? 'sur ' + sh.att + ' tirs · 14 j' : 'aucun tir encore'}</div></a>
        <a class="tile" href="${nt ? '#/test/' + nt.t.id : '#/tests'}" style="display:block;background:var(--accent);color:var(--on-accent);border:0"><div class="k" style="color:inherit;opacity:.8">Prochain test</div><div class="v num" style="font-size:24px;white-space:normal">${nt ? esc(nt.t.name) : '—'}</div><div class="s" style="color:inherit;opacity:.8">${!nt ? '' : nt.days === null ? 'jamais fait' : nt.days <= 0 ? 'à refaire' : 'dans ' + nt.days + ' j'}</div></a></div>
      ${weekCard(sess, now)}
      ${advice ? `<a href="#/recovery" class="card rise" style="--i:4;margin-top:12px;display:block;border-color:var(--warning)"><b style="font-size:14px">À surveiller</b><div class="d" style="font-size:14px;margin-top:4px">${esc(advice.text)}</div></a>` : ''}
      <section class="card flat rise" style="--i:5"><div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0 4px"><b style="font-size:16px">Objectifs</b><a class="link" href="#/goals">Voir</a></div>
        ${goals.length ? goals.map((g) => { const t = store.get('tests', g.testId); const cur = L.goalCurrent(g, now); const p = cur == null ? 0 : D.goalProgress(g, cur);
          return `<div style="padding:10px 0;border-top:1px solid var(--border)"><div style="display:flex;justify-content:space-between;font-size:15px"><span>${esc(goalName(g, t))}</span><b>${D.pct(p)} %</b></div><div class="bar-track" style="margin-top:8px"><div class="bar-fill" style="width:${D.pct(p)}%"></div></div></div>`; }).join('')
          : `<div class="row"><span class="d" style="font-size:15px">Fixe-toi un objectif sur un test ou sur ton pourcentage de tirs.</span></div>`}</section>
      ${hasData ? '' : `<p class="small rise" style="--i:6;text-align:center;margin-top:16px">Rien d’enregistré pour l’instant : appuie sur ▶ pour ta première séance.</p>`}`;
    },
  };
}
function weekCard(sess, now) {
  const days = D.weekDays(L.plans(), sess, now, 0); const todayPlans = days.find((d) => d.today).plans.filter((p) => !p.sessionId);
  const next = todayPlans[0] || days.filter((d) => d.key > D.dayKey(now)).flatMap((d) => d.plans).find((p) => !p.sessionId);
  return `<section class="card rise" style="--i:4;margin-top:12px" aria-label="Semaine programmée"><div style="display:flex;justify-content:space-between;align-items:center"><b>Ma semaine</b><a class="link" href="#/training">Programmer</a></div>
    <div style="display:flex;justify-content:space-between;margin-top:12px">${days.map((d) => { const done = d.sessions.length > 0, pl = d.plans.length > 0;
      return `<div style="text-align:center;flex:1"><div class="small" style="font-size:12px;${d.today ? 'color:var(--primary);font-weight:700' : ''}">${D.DAY_LETTERS[d.i]}</div><div style="width:34px;height:34px;margin:4px auto 0;border-radius:17px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;${done ? 'background:var(--success);color:var(--bg)' : pl ? 'border:2px solid var(--primary);color:var(--primary)' : 'background:var(--raised);color:var(--tx3)'}" aria-label="${D.DAY_NAMES[d.i]} : ${done ? 'séance faite' : pl ? 'séance prévue' : 'repos'}">${done ? '✓' : pl ? d.plans.length : ''}</div></div>`; }).join('')}</div>
    ${next ? `<div class="row" style="margin-top:8px;border-top:1px solid var(--border)"><span class="grow"><span class="t" style="display:block">${next.day === D.dayKey(now) ? 'Aujourd’hui' : D.DAY_NAMES[(new Date(next.day + 'T12:00').getDay() + 6) % 7]} : ${esc(L.planName(next))}</span><span class="d" style="display:block">${next.duration} min · RPE ${next.rpe} prévu</span></span><button class="chip" data-act="startPlan" data-id="${next.id}">Faire</button></div>` : `<p class="small" style="margin-top:10px">Rien de programmé. Planifie tes séances de la semaine.</p>`}</section>`;
}
export function goalName(g, t) {
  if (g.kind === 'shots') return (D.SHOT_TYPES.find((x) => x[0] === g.shotType)?.[1] || 'Tirs') + ' à ' + g.target + ' %';
  return (t?.name || 'Test') + ' → ' + D.fmtValue(g.target, t?.unit);
}
