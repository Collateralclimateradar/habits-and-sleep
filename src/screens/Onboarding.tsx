import { L, T } from '../domain/lang';
import { useEffect, useRef, useState } from 'preact/hooks';
import { store, useJournal } from '../data/context';
import { exampleJournal } from '../data/example';
import { fromStarter, STARTERS } from '../domain/defaults';
import { describeSchedule } from '../domain/habits';
import { placeBed } from '../domain/sleep';
import { clock, duration, parseHM, plural, toHM, wrap } from '../domain/time';
import type { Journal } from '../domain/types';
import { Field, Stepper } from '../ui/controls';
import { Mark } from '../ui/Mark';
import { NightTrack } from '../ui/NightTrack';
import { Patch } from '../ui/Patch';
import { Quick } from '../ui/Quick';
import { pickBackup } from './Preferences';

// Rows of the cover quilt. Letters are colours, capitals are kept, dots are gaps.
const COVER = ['PSo.HCPSR', 'S.PMSPO.H', 'HPSCR.PSM', '.OPSHPCSP', 'PSM.PORHS', 'CPHSPS.PO'];
const DYE: Record<string, string> = { p: 'pine', s: 'slate', h: 'heather', c: 'clay', r: 'rose', o: 'ochre', m: 'moss' };

export function Cover() {
  return <div class="cover" aria-hidden="true">{[...COVER, ...COVER].flatMap((row, y) => [...row].map((c, x) => (
    <Patch key={`${y}${x}`} color={DYE[c.toLowerCase()] ?? 'stone'} status={c === '.' ? 'missed' : c === c.toUpperCase() ? 'done' : 'open'} />
  )))}</div>;
}

export function Onboarding() {
  const { today, settings, where } = useJournal();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [own, setOwn] = useState('');
  const [bed, setBed] = useState(settings.usualBed), [wake, setWake] = useState(settings.usualWake);
  const [goal, setGoal] = useState(settings.sleepGoal);
  const [error, setError] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<Journal | null>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step) head.current?.focus(); window.scrollTo(0, 0); }, [step]);

  const finish = () => {
    const starters = STARTERS.filter((s) => picked.includes(s.name)).map((s, i) => fromStarter(s, today, i + 1));
    const name = own.trim();
    if (name) starters.push(fromStarter({ name, category: 'Health', part: 'any', color: 'pine', icon: 'plant', cue: '', schedule: { kind: 'daily' } }, today, starters.length + 1));
    if (starters.length) store.putHabits(...starters);
    store.setSettings({ onboarded: true, usualBed: bed, usualWake: wake, sleepGoal: goal });
    if (where === 'device') void navigator.storage?.persist?.().catch(() => {});
    location.hash = '#today';
  };
  const toggle = (n: string) => setPicked(picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n]);
  const count = picked.length + (own.trim() ? 1 : 0);

  if (step === 0) return (
    <main class="welcome">
      <Cover />
      <div class="welcome-text">
        <div class="quick"><Mark /><Quick /></div>
        <h1>{T('Sleep well. Keep small promises.')}</h1>
        <p>{T('A quiet journal for your habits and your nights. Each day you keep something adds a patch. A quilt with gaps in it still keeps you warm.')}</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-big" onClick={() => setStep(1)}>{T('Set up in a minute')}</button>
          <button type="button" class="btn btn-big" onClick={() => store.showExample(exampleJournal(today))}>{T('Look around an example')}</button>
        </div>
        <p class="fine">{where === 'account' ? T('Only you can see your records.') : T('Your records stay on this device.')} <label class="link file">{T('Restore a backup')}<input type="file" accept=".json,application/json" onChange={async (e) => {
          const f = e.currentTarget.files?.[0];
          if (!f) return;
          const r = await pickBackup(f);
          if (typeof r === 'string') setError(r);
          else { setIncoming(r); if (!(await store.replaceAll(r))) setError(T('The backup couldn’t be fully saved. Try again.')); }
        }} /></label></p>
        {error && <p class="error" role="alert">{error}</p>}
        {incoming && !error && <p role="status">{T('Restored.')}</p>}
      </div>
    </main>
  );

  return (
    <main class="setup">
      <div class="quick"><Mark /><Quick /></div>
      {step === 1 ? <>
        <h1 tabIndex={-1} ref={head}>{T('What would you like to keep up?')}</h1>
        <p class="lede">{T('One or two is plenty. Everything can be changed later.')}</p>
        <ul class="picks">{STARTERS.map((s) => (
          <li key={s.name}><button type="button" aria-pressed={picked.includes(s.name)} onClick={() => toggle(s.name)}>
            <Patch color={s.color} icon={s.icon} status={picked.includes(s.name) ? 'done' : 'open'} />
            <span class="row-text"><span class="row-name">{T(s.name)}</span><span class="row-meta">{[s.target && `${s.target} ${T(s.unit!)}`, s.target ? describeSchedule(s.schedule).toLowerCase() : describeSchedule(s.schedule), s.cue && L(`after ${s.cue}`, `بعد ${T(s.cue)}`)].filter(Boolean).join(L(', ', '، '))}</span></span>
          </button></li>
        ))}</ul>
        <Field label={T('Or write your own')}><input type="text" maxLength={60} value={own} autocomplete="off" onInput={(e) => setOwn(e.currentTarget.value)} /></Field>
        {count > 3 && <p class="hint">{L(`That’s ${count}. Starting with fewer often lasts longer, but it’s up to you.`, `العدد الآن ${count}. البداية بعدد أقل تدوم أكثر غالبًا، والقرار لك.`)}</p>}
        <div class="actions"><button type="button" class="btn" onClick={() => setStep(0)}>{T('Back')}</button>
          <button type="button" class="btn btn-primary" onClick={() => setStep(2)}>{count ? L(`Continue with ${plural(count, 'habit')}`, `المتابعة (${plural(count, 'habit')})`) : T('Skip for now')}</button></div>
      </> : <>
        <h1 tabIndex={-1} ref={head}>{T('What does a usual night look like?')}</h1>
        <p class="lede">{T('A rough idea is fine. It saves you typing each morning.')}</p>
        <p class="big-duration">{duration(wrap(wake - bed) || 1440)}</p>
        <NightTrack bed={placeBed(bed, wake)} wake={wake} style={settings.clock} onChange={(b, w) => { setBed(wrap(b)); setWake(w); }} />
        <div class="two">
          <Field label={T('Bedtime')}><input type="time" value={toHM(bed)} onInput={(e) => { const m = parseHM(e.currentTarget.value); if (m !== null) setBed(m); }} /></Field>
          <Field label={T('Wake-up')}><input type="time" value={toHM(wake)} onInput={(e) => { const m = parseHM(e.currentTarget.value); if (m !== null) setWake(m); }} /></Field>
        </div>
        <div class="pref"><span>{T('How much would you like?')}</span><Stepper label={T('Nightly goal')} value={goal} min={300} max={660} step={15} format={duration} onChange={setGoal} /></div>
        <p class="hint">{L(`Most adults do well with seven hours or more. With this wake-up, ${duration(goal)} means lights out by ${clock(wake - goal, settings.clock)}.`, `سبع ساعات أو أكثر تناسب معظم البالغين. مع وقت الاستيقاظ هذا، ${duration(goal)} تعني النوم قبل ${clock(wake - goal, settings.clock)}.`)}</p>
        <div class="actions"><button type="button" class="btn" onClick={() => setStep(1)}>{T('Back')}</button><button type="button" class="btn btn-primary" onClick={finish}>{T('Open my journal')}</button></div>
      </>}
    </main>
  );
}
