import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, chip, haptic, openSheet, toast, navigate } from '../ui.js';

/** Séance rapide : ≤ 5 taps, préremplie avec la dernière séance, brouillon sauvegardé en continu. */
export function openSessionSheet({ template = null, edit = null, planId = null } = {}) {
  const last = store.getSetting('lastSession', { type: 'tirs', duration: 45, rpe: 6 });
  const draft = !edit && !template ? store.getSetting('sessionDraft', null) : null;
  const fresh = draft && Date.now() - draft.t < 12 * 3600e3 ? draft : null;
  const st = edit ? { type: edit.type, duration: edit.duration, rpe: edit.rpe, notes: edit.notes || '', at: edit.at }
    : template ? { type: template.type, duration: template.duration, rpe: template.rpe, notes: '', at: Date.now() }
    : { type: fresh?.type ?? last.type, duration: fresh?.duration ?? last.duration, rpe: fresh?.rpe ?? last.rpe, notes: fresh?.notes ?? '', at: Date.now() };
  let saved = false;
  const persist = () => { if (!edit && !saved) store.setSetting('sessionDraft', { ...st, t: Date.now() }); };
  const body = () => `<h2>${edit ? 'Modifier la séance' : template ? esc(template.name) : 'Séance rapide'}</h2>
    <div class="chips scroll" style="margin-top:12px" role="group" aria-label="Type">${D.SESSION_TYPES.map(([k, l]) => chip(l, st.type === k, `data-act="type" data-k="${k}"`)).join('')}</div>
    <div class="card" style="margin-top:12px;padding:14px 16px"><div class="small">Durée</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:6px"><button class="icon-btn" data-act="dur" data-d="-5" aria-label="Moins cinq minutes">${I.minus}</button>
        <div class="bignum" style="flex:1;text-align:center;font-size:64px" aria-live="polite">${st.duration}<span style="font-size:22px;color:var(--tx3)"> min</span></div>
        <button class="icon-btn solid" data-act="dur" data-d="5" aria-label="Plus cinq minutes">${I.plus}</button></div>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="chip" data-act="dur" data-d="15" style="flex:1;justify-content:center">+15</button><button class="chip" data-act="dur" data-d="30" style="flex:1;justify-content:center">+30</button></div></div>
    <div class="lbl" style="margin-top:14px">Intensité ressentie (RPE) · <b>${D.RPE_LABELS[st.rpe]}</b></div>
    <div class="scale" style="grid-template-columns:repeat(5,1fr);margin-top:8px" role="group" aria-label="RPE de 1 à 10">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button class="${st.rpe === n ? 'on' : ''}" data-act="rpe" data-n="${n}" aria-pressed="${st.rpe === n}">${n}</button>`).join('')}</div>
    <div class="card" style="margin-top:12px;padding:14px 16px;background:var(--accent);color:var(--on-accent);border:0"><div style="font-size:13px;font-weight:600">Charge de la séance</div>
      <div class="bignum" style="font-size:30px;margin-top:2px">${st.duration} × ${st.rpe} = ${st.duration * st.rpe}</div></div>
    <textarea class="field" data-f="notes" rows="2" maxlength="300" placeholder="Ajouter une note (facultatif)" style="margin-top:12px;border-style:dashed" aria-label="Note">${esc(st.notes)}</textarea>`;
  const ctl = openSheet(body(), {
    footer: `<button class="btn" data-act="save">Enregistrer la séance</button>`,
    onClose: () => { if (!saved) persist(); },
    actions: {
      type: (el) => { st.type = el.dataset.k; redraw(); },
      dur: (el) => { st.duration = Math.min(600, Math.max(5, st.duration + Number(el.dataset.d))); haptic(6); redraw(); },
      rpe: (el) => { st.rpe = Number(el.dataset.n); haptic(8); redraw(); },
      save: () => {
        const rec = L.saveSession({ id: edit?.id, at: st.at, type: st.type, duration: st.duration, rpe: st.rpe, notes: st.notes, templateId: template?.id, planId });
        saved = true; store.setSetting('sessionDraft', null); ctl.close();
        toast(`Séance enregistrée · charge ${D.load(rec)}`, { ms: 3500, undo: edit ? null : () => { L.unlinkSession(rec.id); store.del('sessions', rec.id); } });
      },
    },
  });
  function redraw() { const sc = ctl.body.scrollTop; ctl.setHTML(body()); ctl.body.scrollTop = sc; persist(); }
  ctl.el.addEventListener('input', (e) => { if (e.target.dataset.f === 'notes') { st.notes = e.target.value; persist(); } });
  return ctl;
}

/** Menu du bouton central « Démarrer ». */
export function openStartSheet() {
  const open = L.openSeries();
  const tpls = L.templates();
  const row = (act, id, icon, t, d) => `<button class="row" data-act="${act}" data-id="${id}" style="min-height:68px;width:100%;text-align:left"><span class="icon-btn" style="background:var(--raised)">${icon}</span><span class="grow"><span class="t" style="display:block">${esc(t)}</span><span class="d" style="display:block">${esc(d)}</span></span>${I.chev}</button>`;
  const ctl = openSheet(`<h2>Démarrer</h2><div class="card flat" style="margin-top:12px">
    ${row('shots', '', I.target, open ? 'Reprendre le compteur de tirs' : 'Compteur de tirs', open ? D.shotCounts(open).made + '/' + D.shotCounts(open).att + ' en cours' : '1 tap par tir')}
    ${row('quick', '', I.plus, 'Séance rapide', 'Durée + intensité, 2 minutes')}
    ${tpls.map((t) => row('tpl', t.id, I.list, t.name, D.SESSION_TYPES.find((x) => x[0] === t.type)?.[1] + ' · ' + t.duration + ' min · RPE ' + t.rpe)).join('')}</div>`, {
    actions: {
      shots: () => { L.startSeries(); navigate('#/shots'); },
      quick: () => { ctl.close(); setTimeout(() => openSessionSheet(), 60); },
      tpl: (el) => { const t = store.get('templates', el.dataset.id); ctl.close(); setTimeout(() => openSessionSheet({ template: t }), 60); },
    },
  });
}
