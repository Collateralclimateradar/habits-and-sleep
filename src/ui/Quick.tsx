import { Moon, Sun } from 'lucide-preact';
import { store, useJournal } from '../data/context';
import { exampleJournal } from '../data/example';
import { setLang, T, type Lang } from '../domain/lang';

export function switchLang(lang: Lang) {
  setLang(lang);
  store.setSettings({ lang });
  // The example's own words are made up in whichever language is on.
  if (store.state.mode === 'example') store.showExample(exampleJournal(store.state.today));
}

const isDark = (theme: 'auto' | 'light' | 'dark') => {
  const host = document.documentElement.dataset.theme;
  return theme === 'auto' ? (host ? host === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) : theme === 'dark';
};

/** Language and light or dark, one tap away on every screen. */
export function Quick() {
  const { settings } = useJournal();
  const dark = isDark(settings.theme), other: Lang = settings.lang === 'ar' ? 'en' : 'ar';
  return <>
    <button type="button" class="quick-btn" lang={other} onClick={() => switchLang(other)}>{other === 'ar' ? 'العربية' : 'English'}</button>
    <button type="button" class="quick-btn quick-icon" aria-label={T(dark ? 'Use light mode' : 'Use dark mode')} onClick={() => store.setSettings({ theme: dark ? 'light' : 'dark' })}>
      {dark ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
    </button>
  </>;
}
