import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, emptyState } from '../ui.js';
import { openPainSheet } from './checkin.js';

export function recoveryScreen() {
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now(); const w = L.wellnessList(); const pains = L.pains().slice(0, 15); const advice = D.painAdvice(L.pains(), now);
      const avg = D.sleepAvg(w, now); const today = L.wellnessOn(D.dayKey(now));
      const sl = w.slice(0, 14).reverse();
      return `<div class="top rise"><h1 class="title">Récup</h1><a class="btn sm" href="#/checkin" style="width:auto;padding:0 18px">${today ? 'Modifier' : 'Check-in'}</a></div>
      ${advice ? `<div class="card rise" style="--i:1;margin-top:12px;border-color:var(--warning)"><b style="font-size:14px">À surveiller</b><div class="d" style="font-size:14px;margin-top:4px">${esc(advice.text)}</div></div>` : ''}
      <section class="card rise" style="--i:2;margin-top:12px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b>Sommeil · 14 jours</b><span class="num" style="font-size:22px;font-family:var(--font-head);font-weight:700">${avg != null ? D.fmtDur(avg * 60).replace(' 00', '') : '—'}</span></div>
        ${sl.length ? `<div class="bars" style="height:90px">${sl.map((x) => `<div class="b"><i class="${x.sleep < 6 ? 'z' : ''}" style="height:${Math.round((Math.min(x.sleep, 10) / 10) * 80)}px" title="${x.day} : ${x.sleep} h"></i></div>`).join('')}</div>` : `<p class="small" style="margin-top:8px">Fais ton check-in chaque matin pour suivre ton sommeil.</p>`}
        <p class="small" style="margin-top:8px">${avg != null ? 'Moyenne sur 7 jours.' : 'Moyenne affichée dès 3 nuits renseignées.'}</p></section>
      <div class="lbl" style="margin-top:18px">Derniers check-ins</div>
      ${w.length ? `<section class="card flat">${w.slice(0, 7).map((x) => `<div class="row" style="min-height:60px"><span class="grow"><span class="t" style="display:block">${D.fmtDayShort(new Date(x.day + 'T12:00').getTime())}</span><span class="d" style="display:block">Sommeil ${D.fmtDur(x.sleep * 60).replace(' 00', '')} · ${D.FATIGUE_LABELS[x.fatigue]} · courbatures ${D.SORENESS_LABELS[x.soreness].toLowerCase()}</span></span></div>`).join('')}</section>` : `<div class="card">${emptyState({ icon: I.cal, text: 'Aucun check-in pour l’instant.' })}</div>`}
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px"><div class="lbl" style="margin:0">Douleurs</div><button class="chip" data-act="pain">${I.plus} Ajouter</button></div>
      ${pains.length ? `<section class="card flat" style="margin-top:8px">${pains.map((p) => `<div class="row" style="min-height:60px"><span class="grow"><span class="t" style="display:block">${esc(p.zone)} · ${p.intensity}/10</span><span class="d" style="display:block">${D.fmtDayShort(p.at)}${p.note ? ' · ' + esc(p.note) : ''}</span></span><button class="icon-btn" data-act="delPain" data-id="${p.id}" aria-label="Supprimer">${I.trash}</button></div>`).join('')}</section>` : `<p class="small" style="margin-top:8px">Aucune douleur enregistrée.</p>`}
      <p class="small" style="margin-top:14px">AthleteOS ne pose aucun diagnostic. Une douleur qui persiste se voit avec un professionnel de santé.</p>`;
    },
    actions: { pain: () => openPainSheet(), delPain: (el) => L.removeWithUndo('pain', el.dataset.id, 'Douleur supprimée') },
  };
}
