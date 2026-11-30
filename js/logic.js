// Logique applicative : actions qui touchent au stockage (le calcul pur reste dans domain.js).
import * as store from './db.js';
import * as D from './domain.js';
import { toast } from './ui.js';

const byAt = (a, b) => b.at - a.at;
export const sessions = () => store.all('sessions').slice().sort(byAt);
export const allSeries = () => store.all('shotSeries').slice().sort(byAt);
export const doneSeries = () => allSeries().filter((s) => s.status !== 'open' && s.seq.length);
export const openSeries = () => store.all('shotSeries').find((s) => s.status === 'open') || null;
export const tests = () => store.all('tests').slice().sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.createdAt - b.createdAt);
export const resultsOf = (id) => store.all('testResults').filter((r) => r.testId === id).sort((a, b) => a.at - b.at);
export const wellnessList = () => store.all('wellness').slice().sort((a, b) => (a.day < b.day ? 1 : -1));
export const wellnessOn = (day) => store.all('wellness').find((w) => w.day === day) || null;
export const pains = () => store.all('pains').slice().sort(byAt);
export const exercises = () => store.all('exercises').slice().sort((a, b) => a.name.localeCompare(b.name, 'fr'));
export const templates = () => store.all('templates').slice().sort((a, b) => a.createdAt - b.createdAt);
export const plans = () => store.all('plans').slice().sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.createdAt - b.createdAt));
export const planName = (p) => p.name || (D.SESSION_TYPES.find((x) => x[0] === p.type)?.[1] || 'Séance');
export const goals = () => store.all('goals').slice().sort((a, b) => b.createdAt - a.createdAt);
export const activeGoals = () => goals().filter((g) => g.status === 'active');
export const testStats = (t) => D.testStats(resultsOf(t.id), t);

/** Valeur actuelle d'un objectif : meilleur résultat du test, ou % de tirs sur 30 jours. */
export function goalCurrent(g, now = Date.now()) {
  if (g.kind === 'shots') {
    const a = D.addDays(D.startOfDay(now), -29);
    const st = D.shotStats(doneSeries().filter((s) => s.at >= a), g.shotType || null);
    return st.att >= 10 ? Math.round(st.pct * 100) : null; // pas de chiffre sous 10 tirs
  }
  const t = store.get('tests', g.testId); if (!t) return null;
  return D.testStats(resultsOf(t.id), t).best;
}

// ---------- Données de départ ----------
const T = (name, unit, best, protocol, order) => ({ name, unit, best, protocol, custom: false, order });
export function seed() {
  if (store.getSetting('seeded')) return;
  const entries = [];
  [
    T('Tractions max', 'reps', 'higher', 'Prise pronation, bras tendus en bas, menton au-dessus de la barre. Sans élan.', 1),
    T('Pompes max', 'reps', 'higher', 'Corps gainé, poitrine à 2 doigts du sol, sans pause.', 2),
    T('Détente verticale', 'cm', 'higher', 'Meilleur de 3 sauts, départ pieds au sol, avec ou sans élan (toujours le même).', 3),
    T('1 km', 'min:s', 'lower', 'Sur piste ou terrain plat, allure maximale régulière.', 4),
    T('3 km', 'min:s', 'lower', 'Sur piste ou terrain plat, allure maximale régulière.', 5),
    T('20 lancers francs', 'réussis', 'higher', '20 tirs de la ligne, 5 s entre chaque, sans échauffement spécial.', 6),
  ].forEach((t) => entries.push(['tests', t]));
  const X = (name, category) => ['exercises', { name, category, custom: false }];
  [['Lancers francs en série', 'tir'], ['Trois points en 5 spots', 'tir'], ['Catch-and-shoot', 'tir'], ['Tir après dribble', 'tir'], ['Tir mi-distance', 'tir'],
    ['Dribble statique', 'dribble'], ['Dribble en mouvement', 'dribble'], ['Changements de main', 'dribble'], ['Dribble à 2 ballons', 'dribble'],
    ['Lay-up main droite', 'finition'], ['Lay-up main gauche', 'finition'], ['Finition au contact', 'finition'],
    ['Squats', 'force'], ['Fentes', 'force'], ['Tractions', 'force'], ['Pompes', 'force'], ['Gainage', 'force'],
    ['Footing', 'cardio'], ['Fractionné 30/30', 'cardio'], ['Corde à sauter', 'cardio'],
    ['Mobilité hanches', 'mobilite'], ['Étirements mollets', 'mobilite'], ['Mobilité épaules', 'mobilite']].forEach(([n, c]) => entries.push(X(n, c)));
  [['Tirs 45 min', 'tirs', 45, 6], ['Technique 60 min', 'technique', 60, 6], ['Physique 50 min', 'physique', 50, 7]]
    .forEach(([name, type, duration, rpe]) => entries.push(['templates', { name, type, duration, rpe, custom: false }]));
  store.putMany(entries);
  store.setSetting('seeded', true);
}

// ---------- Tirs ----------
export function startSeries(type) {
  const open = openSeries(); if (open) return open;
  return store.put('shotSeries', { type: type || store.getSetting('lastShotType', 'lf'), at: Date.now(), seq: [], status: 'open' });
}
/** Chaque tap est écrit immédiatement. */
export function addShot(s, made) { return store.put('shotSeries', { ...store.get('shotSeries', s.id), seq: [...store.get('shotSeries', s.id).seq, made ? 1 : 0] }, { silent: true }); }
export function undoShot(s) { const c = store.get('shotSeries', s.id); if (!c.seq.length) return c; return store.put('shotSeries', { ...c, seq: c.seq.slice(0, -1) }, { silent: true }); }
export function setSeriesType(s, type) { store.setSetting('lastShotType', type); return store.put('shotSeries', { ...store.get('shotSeries', s.id), type }); }
export function finishSeries(s) {
  const c = store.get('shotSeries', s.id);
  if (!c.seq.length) { store.del('shotSeries', c.id); return null; }
  return store.put('shotSeries', { ...c, status: 'done', endedAt: Date.now() });
}

// ---------- Séances ----------
export function saveSession({ id, at, type, duration, rpe, notes, templateId, planId }) {
  const rec = store.put('sessions', { ...(id ? store.get('sessions', id) : {}), at: at ?? Date.now(), type, duration: Math.max(5, Math.round(duration)), rpe: Math.min(10, Math.max(1, Math.round(rpe))), notes: (notes || '').trim(), templateId: templateId || null });
  store.setSetting('lastSession', { type: rec.type, duration: rec.duration, rpe: rec.rpe });
  if (!id) { // lie la séance à sa programmation (choisie, ou du même jour et du même type)
    const day = D.dayKey(rec.at);
    const plan = planId ? store.get('plans', planId) : plans().find((p) => !p.sessionId && p.day === day && p.type === rec.type);
    if (plan && !plan.sessionId) store.put('plans', { ...plan, sessionId: rec.id });
  }
  return rec;
}

// ---------- Check-in ----------
export function saveWellness(day, v) {
  const ex = wellnessOn(day);
  return store.put('wellness', { ...(ex || {}), day, sleep: v.sleep, fatigue: v.fatigue, soreness: v.soreness });
}
export function addPain({ zone, intensity, note, at }) { return store.put('pains', { zone, intensity, note: (note || '').trim(), at: at ?? Date.now() }); }

export function removeWithUndo(kind, id, label) {
  const { restore } = store.cascade(kind, id);
  toast(label, { undo: () => restore() });
}

export function addPlan({ day, type, duration, rpe, name }) { return store.put('plans', { day, type, duration: Math.max(5, Math.round(duration)), rpe: Math.min(10, Math.max(1, Math.round(rpe))), name: name || '', sessionId: null }); }
export function unlinkSession(sessionId) { store.all('plans').filter((p) => p.sessionId === sessionId).forEach((p) => store.put('plans', { ...p, sessionId: null })); }
