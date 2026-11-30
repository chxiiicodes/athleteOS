import * as store from '../db.js';
import * as D from '../domain.js';
import { $, esc, I, openSheet, toast, download, navigate, haptic } from '../ui.js';
import { PREFS, applyTheme } from '../theme.js';

function openNameSheet() {
  let v = store.getSetting('name', '');
  const ctl = openSheet(`<h2>Ton prénom</h2><input class="field" data-f="n" autofocus maxlength="24" value="${esc(v)}" style="margin-top:16px;font-size:24px;min-height:64px" autocapitalize="words" aria-label="Prénom">`, { footer: `<button class="btn" data-act="ok">${I.check} Enregistrer</button>`, actions: { ok: () => { if (!v.trim()) return; store.setSetting('name', v.trim()); ctl.close(); } } });
  ctl.el.addEventListener('input', (e) => { if (e.target.dataset.f === 'n') v = e.target.value; });
  ctl.el.addEventListener('keydown', (e) => { if (e.key === 'Enter') ctl.el.querySelector('[data-act=ok]').click(); });
}
function openImportConfirm(dump, fileName) {
  const d = dump.data;
  const ctl = openSheet(`<h2>Restaurer cette sauvegarde ?</h2><p class="sub" style="font-size:15px;line-height:1.45">${esc(fileName)} contient ${d.sessions.length} séance(s), ${d.shotSeries.length} série(s) de tirs, ${d.testResults.length} résultat(s) de test. Tes données actuelles seront remplacées.</p>`,
    { footer: `<button class="btn" data-act="go">Remplacer mes données</button>`, actions: { go: async () => {
      try { await store.replaceAll(dump); applyTheme(store.getSetting('theme', 'auto')); ctl.close(); toast('Sauvegarde restaurée', { ms: 3500 }); navigate('#/home'); }
      catch (e) { console.error(e); toast('Restauration impossible, tes données n’ont pas été modifiées.', { error: true, ms: 6000 }); }
    } } });
}
function openResetSheet() {
  const ctl = openSheet(`<h2>Tout effacer ?</h2><p class="sub" style="font-size:15px;line-height:1.45">Séances, tirs, tests, récupération, objectifs : tout sera supprimé de ce téléphone, définitivement. Pense à exporter une sauvegarde avant.</p>`,
    { footer: `<button class="btn danger" data-act="go">Effacer toutes mes données</button>`, actions: { go: async () => { await store.wipe(); try { localStorage.removeItem('athleteos.theme'); } catch { /* ok */ } ctl.close(); location.hash = '#/home'; location.reload(); } } });
}

export function settingsScreen() {
  const row = (act, t, d, icon = I.chev) => `<button class="row" data-act="${act}" style="width:100%;text-align:left"><span class="grow"><span class="t" style="display:block">${t}</span><span class="d" style="display:block">${d}</span></span>${icon}</button>`;
  return {
    nav: true, cls: '',
    render() {
      const pref = store.getSetting('theme', 'auto'); const g = store.getSetting('weeklyGoal', 4);
      const lb = store.getSetting('lastBackup');
      return `<div class="top rise"><a href="#/home" class="icon-btn" aria-label="Retour">${I.back}</a><h1 class="title" style="flex:1;font-size:26px;text-align:center">Réglages</h1><div style="width:48px"></div></div>
      <section class="card flat rise" style="--i:1;margin-top:12px">${row('name', 'Prénom', esc(store.getSetting('name', '')))}
        <div class="step" style="border-top:1px solid var(--border);padding:8px 0"><div class="nm">Séances par semaine<small>Objectif de l’anneau d’accueil</small></div><button data-act="goal" data-d="-1" aria-label="Moins">${I.minus}</button><div class="val">${g}</div><button class="plus" data-act="goal" data-d="1" aria-label="Plus">${I.plus}</button></div></section>
      <div class="lbl" style="margin:20px 0 0">Apparence</div>
      <div class="seg rise" style="--i:2;margin-top:8px" role="group" aria-label="Thème">${PREFS.map(([k, l]) => `<button class="${pref === k ? 'on' : ''}" data-act="theme" data-k="${k}" aria-pressed="${pref === k}">${l}${k === 'arene' ? ' · sombre' : k === 'terrain' ? ' · clair' : ''}</button>`).join('')}</div>
      <p class="small" style="margin-top:8px">Auto suit le thème de ton téléphone.</p>
      <div class="lbl" style="margin:20px 0 0">Données</div>
      <section class="card flat rise" style="--i:3">${row('csvS', 'Exporter les séances (CSV)', 'Pour Excel ou Google Sheets', I.down2)}${row('csvT', 'Exporter les tirs (CSV)', 'Une ligne par série', I.down2)}${row('json', 'Sauvegarde complète (JSON)', 'À garder : il n’y a pas de cloud', I.down2)}${row('import', 'Restaurer une sauvegarde', 'Remplace les données actuelles', I.up2)}<input id="file" type="file" accept="application/json,.json" hidden></section>
      <section class="card flat rise" style="--i:4">${row('reset', '<span style="color:var(--danger-tx)">Tout effacer</span>', 'Supprime toutes les données de ce téléphone', I.trash)}</section>
      <p class="small" style="margin-top:18px;text-align:center">AthleteOS 1.0 · 100 % hors ligne · tes données restent sur ce téléphone<br>Dernière sauvegarde : ${lb ? D.fmtDayShort(lb) : 'jamais'}</p>`;
    },
    actions: {
      name: openNameSheet,
      goal: (el) => { store.setSetting('weeklyGoal', Math.min(14, Math.max(1, store.getSetting('weeklyGoal', 4) + Number(el.dataset.d)))); haptic(6); },
      theme: (el) => { store.setSetting('theme', el.dataset.k); applyTheme(el.dataset.k, true); haptic(10); },
      csvS: () => { download('athleteos-seances.csv', D.sessionsCsv(store.all('sessions')), 'text/csv'); store.setSetting('lastBackup', Date.now()); toast('CSV exporté', { ms: 2500 }); },
      csvT: () => { download('athleteos-tirs.csv', D.shotsCsv(store.all('shotSeries').filter((s) => s.seq.length)), 'text/csv'); toast('CSV exporté', { ms: 2500 }); },
      json: () => { download('athleteos-sauvegarde-' + D.dayKey(Date.now()) + '.json', JSON.stringify(store.exportAll())); store.setSetting('lastBackup', Date.now()); toast('Sauvegarde exportée', { ms: 2500 }); },
      import: () => $('#file').click(),
      reset: openResetSheet,
    },
    setup(root) {
      root.addEventListener('change', async (ev) => {
        const f = ev.target; if (f.id !== 'file') return;
        const file = f.files[0]; f.value = ''; if (!file) return;
        try {
          if (file.size > 50 * 1024 * 1024) throw new Error('trop gros');
          const v = D.validateImport(JSON.parse(await file.text()), store.FORMAT_VERSION);
          if (!v.ok) { toast(v.error, { error: true, ms: 6000 }); return; }
          openImportConfirm(v.dump, file.name);
        } catch { toast('Ce fichier n’est pas une sauvegarde AthleteOS valide.', { error: true, ms: 6000 }); }
      });
    },
  };
}
