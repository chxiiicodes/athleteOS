import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, chip, emptyState, openSheet, toast, haptic } from '../ui.js';
import { openSessionSheet } from './session.js';

const typeName = (k) => D.SESSION_TYPES.find((x) => x[0] === k)?.[1] || k;

export function trainingScreen() {
  let tab = store.getSetting('trainTab', 'seances');
  return {
    nav: true, cls: '',
    render() {
      const now = Date.now(); const sess = L.sessions();
      let body = '';
      if (tab === 'seances') {
        body = `<div class="lbl">Lancer en 2 taps</div><div class="chips scroll">${L.templates().map((t) => `<button class="chip" data-act="tpl" data-id="${t.id}">${esc(t.name)}</button>`).join('')}<button class="chip" data-act="newTpl">${I.plus} Modèle</button></div>
          <div class="lbl" style="margin-top:18px">Historique</div>` + (sess.length ? `<section class="card flat">${sess.slice(0, 60).map((s) => `<button class="row" data-act="edit" data-id="${s.id}" style="width:100%;text-align:left"><span class="grow"><span class="t" style="display:block">${typeName(s.type)} · ${s.duration} min</span><span class="d" style="display:block">${D.fmtDayShort(s.at)} · RPE ${s.rpe} · charge ${D.load(s)}</span></span>${I.chev}</button>`).join('')}</section>`
            : `<div class="card">${emptyState({ icon: I.list, text: 'Aucune séance. Enregistre la première en moins de 2 minutes.', action: 'quick', label: 'Séance rapide' })}</div>`);
      } else {
        const ex = L.exercises();
        body = D.CATEGORIES.map(([k, l]) => { const l2 = ex.filter((e) => e.category === k); return l2.length ? `<div class="lbl" style="margin-top:14px">${l}</div><section class="card flat">${l2.map((e) => `<div class="row" style="min-height:52px"><span class="grow t">${esc(e.name)}</span>${e.custom ? `<button class="icon-btn" data-act="delEx" data-id="${e.id}" aria-label="Supprimer ${esc(e.name)}">${I.trash}</button>` : ''}</div>`).join('')}</section>` : ''; }).join('')
          + `<button class="btn sec" style="margin-top:16px" data-act="newEx">${I.plus} Ajouter un exercice</button>`;
      }
      return `<div class="top rise"><h1 class="title">Training</h1><button class="icon-btn solid" data-act="quick" aria-label="Séance rapide">${I.plus}</button></div>
        <div class="seg rise" style="--i:1;margin-top:12px" role="group"><button class="${tab === 'seances' ? 'on' : ''}" data-act="tab" data-k="seances">Séances</button><button class="${tab === 'exos' ? 'on' : ''}" data-act="tab" data-k="exos">Exercices</button></div>
        <div class="rise" style="--i:2;margin-top:14px">${body}</div>`;
    },
    actions: {
      tab: (el) => { tab = el.dataset.k; store.setSetting('trainTab', tab); },
      quick: () => openSessionSheet(),
      tpl: (el) => openSessionSheet({ template: store.get('templates', el.dataset.id) }),
      edit: (el) => openSessionSheet({ edit: store.get('sessions', el.dataset.id) }),
      newTpl: () => openTemplateSheet(),
      newEx: () => openExerciseSheet(),
      delEx: (el) => L.removeWithUndo('exercise', el.dataset.id, 'Exercice supprimé'),
    },
  };
}

function openExerciseSheet() {
  const st = { name: '', category: 'tir' };
  const ctl = openSheet(`<h2>Nouvel exercice</h2><input class="field" data-f="name" autofocus maxlength="40" placeholder="Nom" style="margin-top:14px" aria-label="Nom"><div class="lbl">Catégorie</div><div class="chips" style="flex-wrap:wrap">${D.CATEGORIES.map(([k, l]) => `<button class="chip${st.category === k ? ' on' : ''}" data-act="cat" data-k="${k}">${l}</button>`).join('')}</div>`, {
    footer: `<button class="btn" data-act="ok">Ajouter</button>`, actions: {
      cat: (el) => { st.category = el.dataset.k; ctl.el.querySelectorAll('[data-act=cat]').forEach((b) => b.classList.toggle('on', b === el)); },
      ok: () => { if (!st.name.trim()) { toast('Donne un nom à l’exercice.', { error: true, ms: 2000 }); return; } store.put('exercises', { name: st.name.trim(), category: st.category, custom: true }); ctl.close(); },
    } });
  ctl.el.addEventListener('input', (e) => { if (e.target.dataset.f === 'name') st.name = e.target.value; });
}
function openTemplateSheet() {
  const st = { name: '', type: 'tirs', duration: 45, rpe: 6 };
  const ctl = openSheet(`<h2>Nouveau modèle</h2><input class="field" data-f="name" autofocus maxlength="30" placeholder="Nom (ex. Tirs 30 min)" style="margin-top:14px" aria-label="Nom">
    <div class="lbl">Type</div><div class="chips scroll">${D.SESSION_TYPES.map(([k, l]) => `<button class="chip${st.type === k ? ' on' : ''}" data-act="ty" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="opt" style="margin-top:12px"><div><div class="lbl">Durée (min)</div><input class="field" type="number" inputmode="numeric" min="5" max="600" data-f="duration" value="45"></div><div><div class="lbl">RPE habituel</div><input class="field" type="number" inputmode="numeric" min="1" max="10" data-f="rpe" value="6"></div></div>`, {
    footer: `<button class="btn" data-act="ok">Créer</button>`, actions: {
      ty: (el) => { st.type = el.dataset.k; ctl.el.querySelectorAll('[data-act=ty]').forEach((b) => b.classList.toggle('on', b === el)); },
      ok: () => { const d = Math.round(st.duration), r = Math.round(st.rpe);
        if (!st.name.trim() || !(d >= 5 && d <= 600) || !(r >= 1 && r <= 10)) { toast('Vérifie le nom, la durée (5–600) et le RPE (1–10).', { error: true, ms: 3000 }); return; }
        store.put('templates', { name: st.name.trim(), type: st.type, duration: d, rpe: r, custom: true }); ctl.close(); },
    } });
  ctl.el.addEventListener('input', (e) => { const f = e.target.dataset.f; if (!f) return; st[f] = f === 'name' ? e.target.value : Number(e.target.value); });
}
