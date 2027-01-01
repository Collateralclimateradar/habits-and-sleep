import { AR } from './ar';

export type Lang = 'en' | 'ar';
let lang: Lang = 'en';
export const getLang = () => lang;
export function setLang(l: Lang) {
  lang = l;
  if (typeof document === 'undefined') return;
  const r = document.documentElement;
  if (r.lang === l && r.dir) return;
  r.lang = l;
  r.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.title = T('Habits and sleep');
}
export const isRTL = () => lang === 'ar';

/** A fixed phrase, looked up by its English text. Anything unknown, such as the user's own words, is left alone. */
export const T = (en: string): string => (lang === 'ar' ? AR[en] ?? en : en);
/** A sentence built from values, written out in both languages because their word order differs. */
export const L = (en: string, ar: string): string => (lang === 'ar' ? ar : en);

/** Keep a name from disturbing the order of the sentence around it when it runs the other way. */
export function iso(s: string): string {
  const ar = /[\u0590-\u08ff]/.test(s);
  return ar === (lang === 'ar') ? s : `\u2068${s}\u2069`;
}
export const quoted = (s: string) => L(`“${iso(s)}”`, `«${iso(s)}»`);

// one, two, 3 to 10, 11 to 99, whole hundreds and zero
const NOUNS: Record<string, [string, string, string, string, string]> = {
  night: ['ليلة واحدة', 'ليلتان', 'ليالٍ', 'ليلة', 'ليلة'],
  'rated night': ['ليلة مقيّمة', 'ليلتان مقيّمتان', 'ليالٍ مقيّمة', 'ليلة مقيّمة', 'ليلة مقيّمة'],
  day: ['يوم واحد', 'يومان', 'أيام', 'يومًا', 'يوم'],
  week: ['أسبوع واحد', 'أسبوعان', 'أسابيع', 'أسبوعًا', 'أسبوع'],
  month: ['شهر واحد', 'شهران', 'أشهر', 'شهرًا', 'شهر'],
  habit: ['عادة واحدة', 'عادتان', 'عادات', 'عادة', 'عادة'],
  entry: ['تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيلًا', 'تسجيل'],
  alert: ['تنبيه واحد', 'تنبيهان', 'تنبيهات', 'تنبيهًا', 'تنبيه'],
  time: ['مرة واحدة', 'مرتان', 'مرات', 'مرة', 'مرة'],
  minute: ['دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة', 'دقيقة'],
};
/** The form a pair takes after a preposition or another noun. */
export const afterPrep = (s: string) => s.replace(/^(\S+)ان(?= |$)/, '$1ين');
export function countAr(n: number, noun: string): string {
  const f = NOUNS[noun];
  if (!f) return `${n} ${noun}`;
  if (n === 1) return f[0];
  if (n === 2) return f[1];
  const r = n % 100;
  return `${n} ${r >= 3 && r <= 10 ? f[2] : r >= 11 ? f[3] : f[4]}`;
}
