// Domaine AthleteOS : fonctions pures, aucune dépendance au navigateur. Testées dans tests/domain.test.mjs.
export const SESSION_TYPES = [['tirs', 'Tirs'], ['technique', 'Technique'], ['physique', 'Physique'], ['match', 'Match'], ['autre', 'Autre']];
export const SHOT_TYPES = [['lf', 'Lancers francs'], ['3pt', 'Trois points'], ['cs', 'Catch-and-shoot'], ['dribble', 'Tir après dribble'], ['mid', 'Mi-distance']];
export const CATEGORIES = [['tir', 'Tir'], ['dribble', 'Dribble'], ['finition', 'Finition'], ['force', 'Force'], ['cardio', 'Cardio'], ['mobilite', 'Mobilité']];
export const RPE_LABELS = ['', 'Très facile', 'Très facile', 'Facile', 'Facile', 'Modéré', 'Modéré', 'Dur', 'Dur', 'Très dur', 'Maximal'];
export const FATIGUE_LABELS = ['', 'Frais', 'Plutôt frais', 'Moyen', 'Fatigué', 'Épuisé'];
export const SORENESS_LABELS = ['', 'Aucune', 'Légères', 'Moyennes', 'Fortes', 'Très fortes'];
export const ZONES = ['Cheville', 'Genou', 'Cuisse', 'Hanche', 'Dos', 'Épaule', 'Poignet', 'Doigts', 'Autre'];
const DAY = 86400000;

// ---------- Dates (heure locale ; une session est comptée au jour de son début) ----------
export const startOfDay = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); };
export const startOfWeek = (ts) => { const d = new Date(startOfDay(ts)); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return d.getTime(); };
export const dayKey = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export function dayDiff(from, to) { // nombre de jours calendaires entre deux instants (sûr face à l'heure d'été)
  const a = new Date(from), b = new Date(to);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
}
export const greeting = (ts) => (new Date(ts).getHours() < 18 ? 'Bonjour' : 'Bonsoir');

// ---------- Formats ----------
export function fmtDur(min) {
  min = Math.max(0, Math.round(Number.isFinite(min) ? min : 0));
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return m + ' min';
  return h + ' h ' + String(m).padStart(2, '0');
}
export function fmtClock(ms) {
  const s = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
  return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
}
export const fmtHour = (ts) => { const d = new Date(ts); return d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0'); };
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const fmtDayLong = (ts) => { const d = new Date(ts); const s = DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; return s[0].toUpperCase() + s.slice(1); };
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const fmtDayShort = (ts) => { const d = new Date(ts); return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()]; };
export const pct = (x) => (Number.isFinite(x) ? Math.round(x * 100) : 0);

// ---------- Séances ----------
export const load = (s) => (s && Number.isFinite(s.duration) && Number.isFinite(s.rpe) ? Math.round(s.duration * s.rpe) : 0);
const isSess = (s) => s && Number.isFinite(s.at) && Number.isFinite(s.duration);
/** Charge d'une semaine (lundi→dimanche) contenant ts. La séance compte le jour où elle commence. */
export function weekStats(sessions, ts) {
  const a = startOfWeek(ts), b = addDays(a, 7);
  const w = sessions.filter((s) => isSess(s) && s.at >= a && s.at < b);
  return { count: w.length, load: w.reduce((t, s) => t + load(s), 0), minutes: w.reduce((t, s) => t + s.duration, 0) };
}
/** Moyenne des 4 semaines précédentes. null tant que l'historique ne couvre pas 4 semaines pleines. */
export function loadReference(sessions, now) {
  const w0 = startOfWeek(now);
  const valid = sessions.filter(isSess);
  if (!valid.length) return null;
  const first = Math.min(...valid.map((s) => s.at));
  if (first >= addDays(w0, -21)) return null; // il faut de l'activité remontant à la 4e semaine précédente
  let t = 0; for (let i = 1; i <= 4; i++) t += weekStats(sessions, addDays(w0, -7 * i)).load;
  return Math.round(t / 4);
}
export function loadDelta(sessions, now) {
  const ref = loadReference(sessions, now); if (ref == null || ref <= 0) return null;
  return Math.round(((weekStats(sessions, now).load - ref) / ref) * 100);
}
export function weeklyLoads(sessions, now, n = 8) {
  const w0 = startOfWeek(now); const out = [];
  for (let i = n - 1; i >= 0; i--) { const t = addDays(w0, -7 * i); out.push({ start: t, ...weekStats(sessions, t) }); }
  return out;
}
export function daysByIntensity(sessions, now, days = 84) {
  const map = {}; for (const s of sessions) if (isSess(s)) map[dayKey(s.at)] = (map[dayKey(s.at)] || 0) + load(s);
  const t0 = startOfDay(now); const out = [];
  for (let i = days - 1; i >= 0; i--) { const k = dayKey(addDays(t0, -i)); out.push({ key: k, load: map[k] || 0 }); }
  return out;
}

// ---------- Tirs ----------
export const shotCounts = (series) => { const seq = series.seq || []; return { att: seq.length, made: seq.reduce((a, b) => a + (b ? 1 : 0), 0) }; };
export function shotStats(list, type = null) {
  let att = 0, made = 0;
  for (const s of list) { if (type && s.type !== type) continue; const c = shotCounts(s); att += c.att; made += c.made; }
  return { att, made, pct: att ? made / att : null };
}
export function shotsByType(list) { return SHOT_TYPES.map(([k, l]) => ({ k, label: l, ...shotStats(list, k) })).filter((x) => x.att > 0); }
export function recentShots(list, now, days = 14) {
  const a = addDays(startOfDay(now), -days + 1);
  return shotStats(list.filter((s) => s.at >= a));
}

// ---------- Tendances / tests ----------
export const MIN_TREND = 3;
/** Tendance sur une série chronologique : null sous 3 mesures. higherBetter=false pour les temps. */
export function trend(values, higherBetter = true) {
  if (values.length < MIN_TREND) return null;
  const last = values[values.length - 1];
  const prev = values.slice(0, -1); const m = prev.reduce((a, b) => a + b, 0) / prev.length;
  if (!m) return 'flat';
  const d = (last - m) / Math.abs(m);
  if (Math.abs(d) < 0.02) return 'flat';
  return (d > 0) === higherBetter ? 'up' : 'down';
}
export function testStats(results, def) {
  const r = results.filter((x) => Number.isFinite(x.value)).sort((a, b) => a.at - b.at);
  const hi = def.best !== 'lower';
  const vals = r.map((x) => x.value);
  const n = vals.length; if (!n) return { n: 0, best: null, last: null, mean: null, sd: null, trend: null };
  const best = hi ? Math.max(...vals) : Math.min(...vals);
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const sd = n >= 2 ? Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : null;
  return { n, best, last: vals[n - 1], mean, sd, trend: trend(vals, hi), series: r };
}
export function fmtValue(v, unit) {
  if (!Number.isFinite(v)) return '—';
  if (unit === 'min:s') { const t = Math.round(v); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
  const s = Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10).replace('.', ',');
  return s + (unit && unit !== 'min:s' ? ' ' + unit : '');
}
/** Saisie "4:12" ou "252" ou "4,5" → nombre (secondes pour min:s). null si invalide. */
export function parseValue(str, unit) {
  const t = String(str ?? '').trim().replace(',', '.'); if (!t) return null;
  if (unit === 'min:s') {
    const m = /^(\d{1,3}):(\d{1,2})$/.exec(t); if (m) return +m[1] * 60 + Math.min(59, +m[2]);
    const n = Number(t); return Number.isFinite(n) && n > 0 ? Math.round(n * 60) : null;
  }
  const n = Number(t); return Number.isFinite(n) && n >= 0 ? n : null;
}

// ---------- Objectifs ----------
export function goalProgress(g, current) {
  if (!Number.isFinite(current) || !Number.isFinite(g.start) || !Number.isFinite(g.target) || g.start === g.target) return 0;
  return clamp01((current - g.start) / (g.target - g.start));
}
export const goalReached = (g, current) => Number.isFinite(current) && (g.target >= g.start ? current >= g.target : current <= g.target);

// ---------- Récupération ----------
export const defaultWellness = (last) => ({ sleep: last?.sleep ?? 7.5, fatigue: last?.fatigue ?? 3, soreness: last?.soreness ?? 1 });
export function sleepAvg(list, now, days = 7) {
  const a = dayKey(addDays(startOfDay(now), -days + 1));
  const v = list.filter((w) => w.day >= a && Number.isFinite(w.sleep)).map((w) => w.sleep);
  return v.length >= MIN_TREND ? v.reduce((x, y) => x + y, 0) / v.length : null;
}
/** Message prudent (aucun diagnostic) si une zone revient ou si la douleur est forte. */
export function painAdvice(pains, now) {
  const a = addDays(startOfDay(now), -13);
  const recent = pains.filter((p) => p.at >= a);
  const byZone = {}; for (const p of recent) (byZone[p.zone] ||= []).push(p);
  for (const [zone, l] of Object.entries(byZone)) {
    const days = new Set(l.map((p) => dayKey(p.at)));
    if (days.size >= 3 || l.some((p) => p.intensity >= 7)) return { zone, text: 'Douleur « ' + zone.toLowerCase() + ' » signalée plusieurs fois ou intense : si elle persiste, parles-en à un professionnel de santé.' };
  }
  return null;
}

// ---------- Export / import ----------
export const COLS = ['sessions', 'shotSeries', 'exercises', 'templates', 'tests', 'testResults', 'wellness', 'pains', 'goals', 'plans'];
const q = (v) => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function sessionsCsv(sessions) {
  const rows = [['date', 'heure', 'type', 'durée (min)', 'RPE', 'charge', 'notes']];
  for (const s of [...sessions].sort((a, b) => a.at - b.at)) rows.push([dayKey(s.at), fmtHour(s.at), s.type, s.duration, s.rpe, load(s), s.notes || '']);
  return '\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n');
}
export function shotsCsv(series) {
  const rows = [['date', 'type de tir', 'tentés', 'réussis', 'pourcentage']];
  for (const s of [...series].sort((a, b) => a.at - b.at)) { const c = shotCounts(s); rows.push([dayKey(s.at), s.type, c.att, c.made, c.att ? Math.round((c.made / c.att) * 100) : '']); }
  return '\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n');
}
export function validateImport(obj, maxVersion = 1) {
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'Fichier illisible.' };
  if (obj.app !== 'athleteos') return { ok: false, error: 'Ce fichier ne vient pas d’AthleteOS.' };
  if (!Number.isInteger(obj.version) || obj.version < 1) return { ok: false, error: 'Version de sauvegarde invalide.' };
  if (obj.version > maxVersion) return { ok: false, error: 'Sauvegarde créée par une version plus récente d’AthleteOS.' };
  if (!obj.data || typeof obj.data !== 'object') return { ok: false, error: 'Données manquantes.' };
  for (const c of COLS) {
    const arr = obj.data[c] ?? []; if (!Array.isArray(arr)) return { ok: false, error: 'Section « ' + c + ' » invalide.' };
    const ids = new Set();
    for (const o of arr) {
      if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !o.id) return { ok: false, error: 'Enregistrement invalide dans « ' + c + ' ».' };
      if (ids.has(o.id)) return { ok: false, error: 'Identifiant en double dans « ' + c + ' ».' }; ids.add(o.id);
    }
  }
  for (const s of obj.data.sessions ?? []) if (!Number.isFinite(s.at) || !Number.isFinite(s.duration) || !Number.isFinite(s.rpe)) return { ok: false, error: 'Une séance a des valeurs invalides.' };
  for (const s of obj.data.shotSeries ?? []) if (!Number.isFinite(s.at) || !Array.isArray(s.seq)) return { ok: false, error: 'Une série de tirs est invalide.' };
  for (const r of obj.data.testResults ?? []) if (!Number.isFinite(r.value) || !Number.isFinite(r.at)) return { ok: false, error: 'Un résultat de test est invalide.' };
  const data = {}; for (const c of COLS) data[c] = obj.data[c] ?? [];
  return { ok: true, dump: { data, settings: obj.settings && typeof obj.settings === 'object' ? obj.settings : {} } };
}
export const clamp01 = (x) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

// ---------- Programmation de la semaine ----------
export const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const DAY_NAMES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
/** Les 7 jours (lundi→dimanche) de la semaine décalée de `offset` semaines, avec séances prévues et faites. */
export function weekDays(plans, sessions, now, offset = 0) {
  const w0 = addDays(startOfWeek(now), 7 * offset); const today = dayKey(now);
  return Array.from({ length: 7 }, (_, i) => {
    const ts = addDays(w0, i); const key = dayKey(ts);
    return { i, ts, key, today: key === today, plans: plans.filter((p) => p.day === key), sessions: sessions.filter((s) => isSess(s) && dayKey(s.at) === key) };
  });
}
export function planStatus(plan, now) {
  if (plan.sessionId) return 'done';
  const t = dayKey(now); return plan.day < t ? 'missed' : plan.day === t ? 'today' : 'upcoming';
}
export const plannedLoad = (plans) => plans.reduce((t, p) => t + (p.duration || 0) * (p.rpe || 0), 0);
export const PLAN_LABELS = { done: 'Fait', missed: 'Manquée', today: 'Aujourd’hui', upcoming: 'À venir' };
