import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, haptic, navigate, toast, openSheet } from '../ui.js';

const hm = (h) => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };

/** Check-in : ≤ 10 s, 3 taps, préremplissage avec la dernière valeur. */
export function checkinScreen() {
  const today = D.dayKey(Date.now());
  const ex = L.wellnessOn(today);
  const v = { ...D.defaultWellness(ex || L.wellnessList()[0]) };
  const lvl = (key, labels) => `<div class="scale" style="grid-template-columns:repeat(5,1fr)" role="group" aria-label="${key}">${[1, 2, 3, 4, 5].map((n) => `<button class="${v[key] === n ? 'on' : ''}" data-act="set" data-k="${key}" data-n="${n}" aria-pressed="${v[key] === n}">${n}</button>`).join('')}</div><div class="small" style="text-align:center;margin-top:6px;min-height:18px">${labels[v[key]]}</div>`;
  return {
    nav: false, cls: 'nonav', noRerender: true,
    render() {
      const pains = L.pains().filter((p) => D.dayKey(p.at) === today);
      return `<div class="top rise"><a href="#/home" class="icon-btn" aria-label="Retour">${I.back}</a><h1 class="title" style="flex:1;font-size:24px;text-align:center">Check-in du jour</h1><div style="width:48px"></div></div>
      <div class="card rise" style="--i:1;margin-top:14px"><div class="lbl" style="margin:0">Sommeil</div><div class="step"><div class="nm">Cette nuit</div>
        <button data-act="sleep" data-d="-0.5" aria-label="Moins une demi-heure">${I.minus}</button><div class="val" style="min-width:92px" aria-live="polite">${hm(v.sleep)}</div><button class="plus" data-act="sleep" data-d="0.5" aria-label="Plus une demi-heure">${I.plus}</button></div></div>
      <div class="card rise" style="--i:2;margin-top:10px"><div class="lbl" style="margin:0 0 8px">Fatigue</div>${lvl('fatigue', D.FATIGUE_LABELS)}</div>
      <div class="card rise" style="--i:3;margin-top:10px"><div class="lbl" style="margin:0 0 8px">Courbatures</div>${lvl('soreness', D.SORENESS_LABELS)}</div>
      <button class="card rise row" style="--i:4;margin-top:10px;width:100%;text-align:left" data-act="pain"><span class="grow"><span class="t" style="display:block">Une douleur ?</span><span class="d" style="display:block">${pains.length ? pains.map((p) => esc(p.zone) + ' ' + p.intensity + '/10').join(' · ') : 'Ajouter (facultatif)'}</span></span><span class="pill">Ajouter</span></button>
      <div class="fixed-bottom"><button class="btn" data-act="ok">${I.check} Valider</button></div>`;
    },
    actions: {
      set: (el) => { v[el.dataset.k] = Number(el.dataset.n); haptic(8); redraw(); },
      sleep: (el) => { v.sleep = Math.min(14, Math.max(0, v.sleep + Number(el.dataset.d))); haptic(6); redraw(); },
      pain: () => openPainSheet(),
      ok: () => { L.saveWellness(today, v); toast('Check-in enregistré', { ms: 2500 }); navigate('#/home'); },
    },
    setup(r) { redraw = () => { const s = r.scrollTop; r.innerHTML = this.render(); r.scrollTop = s; }; },
  };
  var redraw; // eslint-disable-line no-var
}

export function openPainSheet(onDone) {
  const st = { zone: store.getSetting('lastZone', 'Genou'), intensity: 3, note: '' };
  const body = () => `<h2>Une douleur</h2><div class="lbl">Zone</div><div class="chips" style="flex-wrap:wrap">${D.ZONES.map((z) => `<button class="chip${st.zone === z ? ' on' : ''}" data-act="zone" data-z="${z}" aria-pressed="${st.zone === z}">${z}</button>`).join('')}</div>
    <div class="lbl" style="margin-top:14px">Intensité · <b>${st.intensity}/10</b></div><div class="scale" style="grid-template-columns:repeat(5,1fr)">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button class="${st.intensity === n ? 'on' : ''}" data-act="int" data-n="${n}" aria-pressed="${st.intensity === n}">${n}</button>`).join('')}</div>
    <input class="field" data-f="note" maxlength="120" placeholder="Note (facultatif)" style="margin-top:12px" aria-label="Note">`;
  const ctl = openSheet(body(), { footer: `<button class="btn" data-act="ok">Enregistrer</button>`, actions: {
    zone: (el) => { st.zone = el.dataset.z; redraw(); }, int: (el) => { st.intensity = Number(el.dataset.n); haptic(8); redraw(); },
    ok: () => { L.addPain(st); store.setSetting('lastZone', st.zone); ctl.close(); toast('Douleur enregistrée', { ms: 2500 }); window.dispatchEvent(new Event('athleteos:rerender')); onDone?.(); },
  } });
  const redraw = () => { const n = ctl.el.querySelector('[data-f=note]')?.value ?? st.note; st.note = n; ctl.setHTML(body()); ctl.el.querySelector('[data-f=note]').value = st.note; };
  return ctl;
}
