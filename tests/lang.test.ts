/// <reference types="vite/client" />
import { afterEach, describe, expect, it } from 'vitest';
import { AR } from '../src/domain/ar';
import { fromBackup, toBackup } from '../src/domain/backup';
import { fmtDate, spanLabel } from '../src/domain/dates';
import { describeSchedule } from '../src/domain/habits';
import { buildInsights } from '../src/domain/insights';
import { afterPrep, countAr, quoted, setLang, T } from '../src/domain/lang';
import { buildReview } from '../src/domain/review';
import { clock, duration } from '../src/domain/time';
import { exampleJournal } from '../src/data/example';
import { moonAge, moonName } from '../src/ui/Moon';

afterEach(() => setLang('en'));
const sources = Object.values(import.meta.glob<string>('../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }));

describe('Arabic', () => {
  it('has a translation for every fixed phrase', () => {
    expect(sources.length).toBeGreaterThan(20);
    const missing = sources.flatMap((s) => [...s.matchAll(/\bT\('([^']+)'\)/g)].map((m) => m[1]!)).filter((k) => !AR[k]);
    expect([...new Set(missing)]).toEqual([]);
  });
  it('counts nouns properly', () => {
    expect([0, 1, 2, 3, 10, 11, 99, 100, 103, 111].map((n) => countAr(n, 'day')))
      .toEqual(['0 يوم', 'يوم واحد', 'يومان', '3 أيام', '10 أيام', '11 يومًا', '99 يومًا', '100 يوم', '103 أيام', '111 يومًا']);
    expect(afterPrep(countAr(2, 'day'))).toBe('يومين');
  });
  it('changes dates and times with the language', () => {
    const d = () => fmtDate('2026-12-30', { day: 'numeric', month: 'long' });
    expect(d()).toBe('30 December');
    setLang('ar');
    expect(d()).toBe('30 ديسمبر');
    expect(spanLabel('2026-12-19', '2026-12-25')).toBe('19–25 ديسمبر');
    expect(clock(-40, 12)).toBe('11:20\u00a0م');
    expect(duration(470)).toBe('7\u00a0س 50\u00a0د');
    expect(describeSchedule({ kind: 'days', days: [2, 4] })).toBe('الثلاثاء، الخميس');
    setLang('en');
    expect(d()).toBe('30 December');
  });
  it('leaves the user’s own words alone', () => {
    setLang('ar');
    expect(T('Piano')).toBe('Piano');
    expect(quoted('Piano')).toBe('«\u2068Piano\u2069»');
  });
  it('writes reviews and insights without English', () => {
    setLang('ar');
    const today = '2026-12-30', j = exampleJournal(today);
    const r = [buildReview(j, 'week', '2026-12-22', today), buildReview(j, 'month', today, today)];
    const text = [...buildInsights(j, today).flatMap((i) => [i.title, i.detail, i.evidence]),
      ...r.flatMap((x) => [x.headline, ...x.better, ...x.harder, ...x.suggestions.flatMap((s) => [s.title, s.detail, s.action?.label ?? ''])])];
    expect(text.length).toBeGreaterThan(10);
    expect(text.filter((t) => /[A-Za-z]/.test(t))).toEqual([]);
  });
});

it('keeps the language in a backup, and reads one made before there was a choice', () => {
  const j = exampleJournal('2026-12-30');
  expect(fromBackup(toBackup({ ...j, settings: { ...j.settings, lang: 'ar' } })).settings.lang).toBe('ar');
  const old = JSON.parse(toBackup(j));
  delete old.settings.lang;
  expect(fromBackup(JSON.stringify(old)).settings.lang).toBe('en');
});

it('knows the phase of the moon', () => {
  // Full on 3 January and 24 December 2026, new on 12 August 2026 (a solar eclipse).
  expect(moonName('2026-01-03')).toBe('Full moon');
  expect(moonName('2026-12-24')).toBe('Full moon');
  expect(moonName('2026-08-13')).toBe('New moon');
  expect(moonAge('2026-12-30')).toBeGreaterThan(0.5);
});
