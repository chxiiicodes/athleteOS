import * as store from '../db.js';
import * as D from '../domain.js';
import * as L from '../logic.js';
import { esc, I, emptyState } from '../ui.js';
import { spark } from './tests.js';

const PERIODS = [[7, '7 jours'], [30, '30 jours'], [90, '3 mois']];

export function statsScreen() {
  let days = store.getSetting('statsPeriod', 30);
  return {
    nav: false, cls: 'nonav',
    render() {
      const now = Date.now(); const from = D.addDays(D.startOfDay(now), -days + 1);
      const sess = L.sessions().filter((s) => s.at >= from); const series = L.doneSeries().filter((s) => s.at >= from);
      const all = L.sessions(); const total = sess.reduce((t, s) => t + D.load(s), 0); const mins = sess.reduce((t, s) => t + s.duration, 0);
      const weeks = D.weeklyLoads(all, now, 8); const maxW = Math.max(1, ...weeks.map((w) => w.load));
      const w0 = D.startOfWeek(now); const gridStart = D.addDays(w0, -77); const map = {}; for (const s of all) map[D.dayKey(s.at)] = (map[D.dayKey(s.at)] || 0) + D.load(s);
      const mx = Math.max(1, ...Object.values(map)); const cells = [];
      for (let i = 0; i < 84; i++) { const t = D.addDays(gridStart, i); const v = map[D.dayKey(t)] || 0; const lv = t > now ? -1 : v === 0 ? 0 : Math.min(4, 1 + Math.floor((v / mx) * 3.99)); cells.push(`<i style="${lv < 0 ? 'opacity:.35' : `background:var(--heat${lv})`}" title="${D.dayKey(t)} : ${v}"></i>`); }
      const byType = D.shotsByType(series); const st = D.shotStats(series);
      const perSeries = series.slice().sort((a, b) => a.at - b.at).filter((s) => s.seq.length >= 5).map((s) => D.shotCounts(s)).map((c) => (c.made / c.att) * 100);
      const types = D.SESSION_TYPES.map(([k, l]) => ({ l, n: sess.filter((s) => s.type === k).length })).filter((x) => x.n);
      const empty = !all.length && !L.doneSeries().length;
      return `<div class="top rise"><a href="#/home" class="icon-btn" aria-label="Retour">${I.back}</a><h1 class="title" style="flex:1;font-size:26px;text-align:center">Statistiques</h1><div style="width:48px"></div></div>
      <div class="seg rise" style="--i:1;margin-top:12px" role="group" aria-label="Période">${PERIODS.map(([d, l]) => `<button class="${days === d ? 'on' : ''}" data-act="per" data-d="${d}" aria-pressed="${days === d}">${l}</button>`).join('')}</div>
      ${empty ? `<div class="card rise" style="--i:2;margin-top:14px">${emptyState({ icon: I.chart, text: 'Les statistiques apparaissent dès tes premières séances et séries de tirs.' })}</div>` : `
      <section class="card rise" style="--i:2;margin-top:12px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="small">Charge · ${days} j</span><b class="bignum" style="font-size:30px">${total.toLocaleString('fr-FR')}</b></div>
        <div class="small" style="margin-top:4px">${sess.length} séance${sess.length > 1 ? 's' : ''} · ${D.fmtDur(mins)}</div>
        <div class="bars" style="height:100px">${weeks.map((w, i) => `<div class="b"><i class="${w.load ? '' : 'z'}" style="height:${Math.round((w.load / maxW) * 80)}px;${i === 7 ? '' : 'opacity:.7'}"></i><em>${w.load ? w.load : ''}</em></div>`).join('')}</div><div class="small" style="margin-top:6px">Charge par semaine · 8 dernières semaines</div></section>
      <section class="card rise" style="--i:3;margin-top:12px"><span class="small">Régularité · 12 semaines</span><div class="heat" role="img" aria-label="Carte de chaleur des séances" style="grid-template-rows:repeat(7,1fr)">${cells.join('')}</div></section>
      <section class="card rise" style="--i:4;margin-top:12px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="small">Tirs · ${days} j</span><b class="bignum" style="font-size:30px;color:var(--pct)">${st.att >= 10 ? Math.round(st.pct * 100) + ' %' : '—'}</b></div>
        <div class="small" style="margin-top:4px">${st.att ? st.made + ' réussis sur ' + st.att + ' tirs' : 'Aucun tir sur la période'}${st.att && st.att < 10 ? ' · pourcentage affiché dès 10 tirs' : ''}</div>
        ${byType.map((x) => `<div class="hbar"><span class="n">${x.label}</span><span class="tr"><i style="width:${Math.round(x.pct * 100)}%"></i></span><span class="v">${Math.round(x.pct * 100)}%</span></div><div class="small" style="margin:-2px 0 0 138px;font-size:11px">${x.made}/${x.att}${x.att < 10 ? ' · peu de tirs' : ''}</div>`).join('')}
        ${perSeries.length >= D.MIN_TREND ? `<div style="margin-top:12px">${spark(perSeries)}</div><div class="small">Évolution série par série</div>` : byType.length ? `<p class="small" style="margin-top:10px">Évolution dès ${D.MIN_TREND} séries de 5 tirs ou plus.</p>` : ''}</section>
      ${types.length ? `<section class="card rise" style="--i:5;margin-top:12px"><span class="small">Types de séances</span>${types.map((x) => `<div class="hbar"><span class="n">${x.l}</span><span class="tr"><i style="width:${Math.round((x.n / sess.length) * 100)}%"></i></span><span class="v">${x.n}</span></div>`).join('')}</section>` : ''}
      <p class="small" style="margin:14px 0 0;text-align:center">La charge est un repère indicatif, pas un verdict.</p>`}`;
    },
    actions: { per: (el) => { days = Number(el.dataset.d); store.setSetting('statsPeriod', days); } },
  };
}
