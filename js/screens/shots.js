import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, chip, haptic, navigate, toast } from '../ui.js';

/** Compteur de tirs : 1 tap = 1 tir, écrit immédiatement. */
export function shotsScreen() {
  let ser = L.openSeries() || L.startSeries();
  const head = () => `<div class="top rise"><a href="#/home" class="icon-btn" aria-label="Retour (la série est conservée)">${I.back}</a><h1 class="title" style="flex:1;font-size:24px;text-align:center">Compteur de tirs</h1><div style="width:48px"></div></div>
    <div class="chips scroll" style="margin-top:12px" role="group" aria-label="Type de tir">${D.SHOT_TYPES.map(([k, l]) => chip(l, ser.type === k, `data-act="type" data-k="${k}"`)).join('')}</div>`;
  const numbers = () => {
    const c = D.shotCounts(ser); const p = c.att ? Math.round((c.made / c.att) * 100) + ' %' : '— %';
    return { score: `${c.made}<span style="color:var(--tx3)">/${c.att}</span>`, p, tape: ser.seq.slice(-10).map((x) => `<i class="${x ? 'h' : 'm'}"></i>`).join(''), label: `${c.made} réussis sur ${c.att} tirs${c.att ? ', ' + p : ''}` };
  };
  return {
    nav: false, cls: 'nonav', noRerender: true,
    render() {
      const n = numbers();
      return `${head()}
      <div style="text-align:center;margin-top:20px"><div class="small" style="font-size:14px;text-transform:uppercase;letter-spacing:2px">Réussis / tentés</div>
        <div class="bignum" id="score" style="font-size:128px;margin-top:6px" role="status" aria-live="polite" aria-label="${esc(n.label)}">${n.score}</div>
        <div class="bignum" id="pc" style="font-size:56px;color:var(--pct)">${n.p}</div></div>
      <div class="tape" id="tape" style="margin-top:18px" aria-hidden="true">${n.tape}</div>
      <div style="display:flex;gap:12px;margin-top:22px"><button class="shotbtn miss" data-act="miss" aria-label="Raté">${I.close.replace('width="24" height="24"', 'width="44" height="44"')}Raté</button>
        <button class="shotbtn hit" data-act="hit" aria-label="Réussi">${I.check.replace('width="24" height="24"', 'width="44" height="44"')}Réussi</button></div>
      <div style="display:flex;gap:10px;margin-top:14px"><button class="btn sec" style="flex:1" data-act="undo" id="undo" ${ser.seq.length ? '' : 'disabled'}>Annuler le dernier tir</button><button class="btn sec" style="flex:1" data-act="finish">Terminer</button></div>`;
    },
    actions: {
      hit: () => shoot(1), miss: () => shoot(0),
      undo: () => { ser = L.undoShot(ser); haptic(8); paint(); },
      type: (el) => { ser = L.setSeriesType(ser, el.dataset.k); root.querySelectorAll('.chips .chip').forEach((b) => { const on = b.dataset.k === ser.type; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); },
      finish: () => {
        const c = D.shotCounts(ser); const s = L.finishSeries(ser);
        if (s) toast(`Série enregistrée : ${c.made}/${c.att} (${Math.round((c.made / c.att) * 100)} %)`, { ms: 3500 });
        navigate('#/home');
      },
    },
    setup(r) { root = r; paint(); },
  };
  function shoot(made) { ser = L.addShot(ser, made); haptic(made ? 12 : 28); paint(); }
  function paint() {
    if (!root) return; const n = numbers();
    const sc = root.querySelector('#score'); sc.innerHTML = n.score; sc.setAttribute('aria-label', n.label);
    root.querySelector('#pc').textContent = n.p; root.querySelector('#tape').innerHTML = n.tape;
    root.querySelector('#undo').disabled = !ser.seq.length;
  }
}
let root = null;
