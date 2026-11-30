import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, chip, haptic, openSheet, toast } from '../ui.js';
import { openSessionSheet } from './session.js';

export const planTemplate = (p) => ({ name: L.planName(p), type: p.type, duration: p.duration, rpe: p.rpe, id: null });
export const startPlan = (id) => { const p = store.get('plans', id); if (p) openSessionSheet({ template: planTemplate(p), planId: p.id }); };

/** Programmer (ou modifier) une séance : jour, modèle ou type, durée, intensité prévue. */
export function openPlanSheet({ day = D.dayKey(Date.now()), offset = 0, plan = null } = {}) {
  const last = store.getSetting('lastSession', { type: 'tirs', duration: 45, rpe: 6 });
  const st = plan ? { day: plan.day, type: plan.type, duration: plan.duration, rpe: plan.rpe, name: plan.name || '' } : { day, type: last.type, duration: last.duration, rpe: last.rpe, name: '' };
  const days = () => D.weekDays([], [], Date.now(), offset);
  const body = () => `<h2>${plan ? 'Modifier la séance prévue' : 'Programmer une séance'}</h2>
    <div class="lbl">Jour</div><div class="chips scroll" role="group" aria-label="Jour">${days().map((d) => `<button class="chip${st.day === d.key ? ' on' : ''}" data-act="day" data-k="${d.key}" aria-pressed="${st.day === d.key}">${D.DAY_NAMES[d.i].slice(0, 3)}. ${new Date(d.ts).getDate()}</button>`).join('')}</div>
    ${L.templates().length && !plan ? `<div class="lbl">Modèle</div><div class="chips scroll">${L.templates().map((t) => `<button class="chip" data-act="tpl" data-id="${t.id}">${esc(t.name)}</button>`).join('')}</div>` : ''}
    <div class="lbl">Type</div><div class="chips scroll">${D.SESSION_TYPES.map(([k, l]) => chip(l, st.type === k, `data-act="type" data-k="${k}"`)).join('')}</div>
    <div class="card" style="margin-top:12px;padding:12px 16px"><div style="display:flex;align-items:center;gap:10px"><button class="icon-btn" data-act="dur" data-d="-5" aria-label="Moins cinq minutes">${I.minus}</button>
      <div class="bignum" style="flex:1;text-align:center;font-size:48px" aria-live="polite">${st.duration}<span style="font-size:20px;color:var(--tx3)"> min</span></div><button class="icon-btn solid" data-act="dur" data-d="5" aria-label="Plus cinq minutes">${I.plus}</button></div></div>
    <div class="lbl" style="margin-top:12px">Intensité prévue (RPE) · <b>${D.RPE_LABELS[st.rpe]}</b></div>
    <div class="scale" style="grid-template-columns:repeat(5,1fr)">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button class="${st.rpe === n ? 'on' : ''}" data-act="rpe" data-n="${n}" aria-pressed="${st.rpe === n}">${n}</button>`).join('')}</div>`;
  const ctl = openSheet(body(), {
    footer: `<button class="btn" data-act="save">${plan ? 'Enregistrer' : 'Programmer'}</button>${plan ? `<button class="btn sec" style="margin-top:8px" data-act="del">Supprimer cette séance prévue</button>` : ''}`,
    actions: {
      day: (el) => { st.day = el.dataset.k; redraw(); },
      tpl: (el) => { const t = store.get('templates', el.dataset.id); Object.assign(st, { type: t.type, duration: t.duration, rpe: t.rpe, name: t.name }); haptic(8); redraw(); },
      type: (el) => { st.type = el.dataset.k; st.name = ''; redraw(); },
      dur: (el) => { st.duration = Math.min(600, Math.max(5, st.duration + Number(el.dataset.d))); haptic(6); redraw(); },
      rpe: (el) => { st.rpe = Number(el.dataset.n); haptic(8); redraw(); },
      save: () => {
        if (plan) store.put('plans', { ...store.get('plans', plan.id), ...st }); else L.addPlan(st);
        ctl.close(); toast('Séance programmée · ' + D.DAY_NAMES[(new Date(st.day + 'T12:00').getDay() + 6) % 7], { ms: 2500 });
      },
      del: () => { ctl.close(); L.removeWithUndo('plan', plan.id, 'Séance prévue supprimée'); },
    },
  });
  const redraw = () => { const sc = ctl.body.scrollTop; ctl.setHTML(body()); ctl.body.scrollTop = sc; };
}
