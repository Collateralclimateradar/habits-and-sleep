import { iso, L, quoted, T } from '../domain/lang';
import { useState } from 'preact/hooks';
import { store, useJournal } from '../data/context';
import { LIMITS } from '../domain/backup';
import { addDays, dayName, isISODate } from '../domain/dates';
import { CATEGORIES, COLORS, COLOR_NAMES, fromStarter, newId, PARTS, STARTERS, type Starter } from '../domain/defaults';
import { AR } from '../domain/ar';
import { currentPlan, describeSchedule, moveStart, revisePlan, sameSchedule, startOf } from '../domain/habits';
import { parseHM } from '../domain/time';
import type { Habit, ISODate, Schedule } from '../domain/types';
import { Field, Segmented, Sheet, Stepper, toast } from '../ui/controls';
import { HabitIcon, ICONS } from '../ui/icons';
import { Patch } from '../ui/Patch';

/** The built-in categories are stored in English, whichever language they were picked in. */
const canonical = (c: string) => CATEGORIES.concat('Other').find((x) => AR[x] === c) ?? c;

export function blankHabit(today: ISODate, order: number): Habit {
  return {
    id: newId(), name: '', category: 'Health', part: 'any', color: 'pine', icon: 'plant', cue: '', measure: 'check', unit: '', step: 1,
    plans: [{ from: today, schedule: { kind: 'daily' }, target: 1 }], pauses: [], archivedOn: null, reminder: null, order,
  };
}

export function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const { today, habits, settings } = useJournal();
  const [base, setBase] = useState<Habit>(() => habit ?? blankHabit(today, store.nextOrder()));
  const plan = currentPlan(base);
  const [f, setF] = useState(() => read(base));
  const [tried, setTried] = useState(false);
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });

  function read(h: Habit) {
    const p = currentPlan(h);
    return {
      name: h.name, category: T(h.category), part: h.part, color: h.color, icon: h.icon, cue: h.cue, measure: h.measure, unit: h.unit,
      step: h.step, reminder: h.reminder ?? '', start: startOf(h), target: String(h.measure === 'count' ? p.target : 8), kind: p.schedule.kind,
      days: p.schedule.kind === 'days' ? p.schedule.days : [1, 3, 5],
      times: p.schedule.kind === 'quota' ? p.schedule.times : 3,
      every: p.schedule.kind === 'interval' ? p.schedule.every : 2,
    };
  }
  const useStarter = (s: Starter) => { const h = fromStarter(s, today, base.order); setBase(h); setF(read(h)); };

  const schedule: Schedule = f.kind === 'days' ? { kind: 'days', days: [...f.days].sort() }
    : f.kind === 'quota' ? { kind: 'quota', times: f.times } : f.kind === 'interval' ? { kind: 'interval', every: f.every } : { kind: 'daily' };
  const target = f.measure === 'count' ? Number(f.target) : 1;
  const name = f.name.trim();
  const errors = {
    name: !name ? T('Give the habit a name.') : habits.some((h) => h.id !== base.id && !h.archivedOn && h.name.toLowerCase() === name.toLowerCase()) ? T('You already have a habit with this name.') : null,
    days: f.kind === 'days' && !f.days.length ? T('Choose at least one day.') : null,
    target: !Number.isInteger(target) || target < 1 || target > LIMITS.target ? T('Enter a whole number, 1 or more.') : null,
    step: f.measure === 'count' && (!Number.isInteger(f.step) || f.step < 1 || f.step > LIMITS.target) ? T('Enter a whole number, 1 or more.') : null,
    start: !isISODate(f.start) ? T('Choose a start day.') : f.start < addDays(today, -3650) || f.start > addDays(today, 365) ? T('Choose a day within the last ten years or the next one.') : null,
    reminder: f.reminder && parseHM(f.reminder) === null ? T('Enter a time.') : null,
  };
  const bad = Object.values(errors).some(Boolean);
  const goalChanged = !!habit && (plan.target !== target || !sameSchedule(plan.schedule, schedule));

  const save = (e: Event) => {
    e.preventDefault();
    setTried(true);
    if (bad) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.sheet .error')?.scrollIntoView({ block: 'center' }));
      return;
    }
    let h: Habit = {
      ...base, name, category: canonical(f.category.trim()) || 'Other', part: f.part, color: f.color, icon: f.icon, cue: f.cue.trim(), measure: f.measure,
      unit: f.measure === 'count' ? f.unit.trim() : '', step: f.measure === 'count' ? f.step : 1, reminder: f.reminder || null,
    };
    if (habit) h = revisePlan(moveStart(h, f.start), schedule, target, today);
    else h = { ...h, plans: [{ from: f.start, schedule, target }] };
    const undo = store.putHabits(h);
    toast(habit ? T('Changes saved') : L(`${iso(h.name)} added`, `أُضيفت ${quoted(h.name)}`), undo);
    onClose();
  };
  const show = (e: string | null) => (tried ? e : null);
  const week = Array.from({ length: 7 }, (_, i) => (settings.weekStart + i) % 7);
  const unused = STARTERS.filter((s) => !habits.some((h) => !h.archivedOn && (h.name === s.name || h.name === AR[s.name])));

  return (
    <Sheet title={habit ? T('Edit habit') : T('New habit')} onClose={onClose} guard>
      <form onSubmit={save} noValidate>
        <div class="name-row">
          <Patch color={f.color} icon={f.icon} status="done" size="l" />
          <Field label={T('Name')} error={show(errors.name)}>
            <input type="text" value={f.name} maxLength={LIMITS.name} autocomplete="off" placeholder={T('Keep it small')} onInput={(e) => set({ name: e.currentTarget.value })} />
          </Field>
        </div>
        {!habit && !f.name && unused.length > 0 && (
          <div class="starters" role="group" aria-label={T('Ideas')}>
            {unused.slice(0, 4).map((s) => <button type="button" key={s.name} class="chip" onClick={() => useStarter(s)}>{T(s.name)}</button>)}
          </div>
        )}

        <div class="form-block">
          <h3>{T('How often')}</h3>
          <Segmented label={T('How often')} value={f.kind} onChange={(kind) => set({ kind })} options={[
            { value: 'daily', label: T('Every day') }, { value: 'days', label: T('Set days') }, { value: 'quota', label: T('Weekly') }, { value: 'interval', label: T('Interval') },
          ]} />
          {f.kind === 'days' && (
            <div class="day-picks" role="group" aria-label={T('Days')}>
              {week.map((d) => (
                <label key={d}>
                  <input type="checkbox" checked={f.days.includes(d)} aria-label={dayName(d)} onChange={() => set({ days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] })} />
                  <span aria-hidden="true">{L(dayName(d, 'short').slice(0, 2), dayName(d, 'narrow'))}</span>
                </label>
              ))}
            </div>
          )}
          {show(errors.days) && <p class="error" role="alert">{errors.days}</p>}
          {f.kind === 'quota' && <><Stepper label={T('Times a week')} value={f.times} min={1} max={7} format={(n) => describeSchedule({ kind: 'quota', times: n })} onChange={(times) => set({ times })} /><p class="hint">{T('Any days you like. A quiet day is never a miss.')}</p></>}
          {f.kind === 'interval' && <Stepper label={T('Days between')} value={f.every} min={2} max={90} format={(n) => describeSchedule({ kind: 'interval', every: n })} onChange={(every) => set({ every })} />}
        </div>

        <div class="form-block">
          <h3>{T('What counts')}</h3>
          <Segmented label={T('What counts')} value={f.measure} onChange={(measure) => set({ measure })} options={[{ value: 'check', label: T('Doing it at all') }, { value: 'count', label: T('Reaching an amount') }]} />
          {f.measure === 'count' && (
            <div class="three">
              <Field label={T('Goal')} error={show(errors.target)}><input type="number" inputMode="numeric" min={1} value={f.target} onInput={(e) => set({ target: e.currentTarget.value })} /></Field>
              <Field label={T('Of')}><input type="text" value={f.unit} maxLength={LIMITS.unit} placeholder={T('glasses')} autocapitalize="none" onInput={(e) => set({ unit: e.currentTarget.value })} /></Field>
              <Field label={T('Each tap adds')} error={show(errors.step)}><input type="number" inputMode="numeric" min={1} value={f.step} onInput={(e) => set({ step: Number(e.currentTarget.value) })} /></Field>
            </div>
          )}
          {goalChanged && <p class="hint">{T('The new goal starts today. Earlier days keep the goal they had.')}</p>}
        </div>

        <div class="form-block">
          <h3>{T('When in the day')}</h3>
          <Segmented label={T('When in the day')} value={f.part} onChange={(part) => set({ part })} options={PARTS.map((p) => ({ value: p.id, label: T(p.label) }))} />
          <Field label={T('Right after')} hint={T('Tying it to something you already do makes it easier to remember.')}>
            <input type="text" value={f.cue} maxLength={LIMITS.cue} placeholder={T('I pour my coffee')} autocapitalize="none" onInput={(e) => set({ cue: e.currentTarget.value })} />
          </Field>
        </div>

        <details class="more" open={!!habit}>
          <summary>{T('Look, category and reminder')}</summary>
          <fieldset class="swatches"><legend>{T('Colour')}</legend>
            <div>{Object.keys(COLORS).map((c) => (
              <label key={c}><input type="radio" name="color" checked={f.color === c} aria-label={T(COLOR_NAMES[c]!)} onChange={() => set({ color: c })} /><span style={{ '--c': COLORS[c] }} /></label>
            ))}</div>
          </fieldset>
          <fieldset class="glyphs"><legend>{T('Icon')}</legend>
            <div>{Object.entries(ICONS).map(([k, [, label]]) => (
              <label key={k} title={T(label)}><input type="radio" name="icon" checked={f.icon === k} aria-label={T(label)} onChange={() => set({ icon: k })} /><span><HabitIcon name={k} /></span></label>
            ))}</div>
          </fieldset>
          <Field label={T('Category')}>
            <input type="text" list="categories" value={f.category} maxLength={LIMITS.category} onInput={(e) => set({ category: e.currentTarget.value })} />
          </Field>
          <datalist id="categories">{[...new Set([...CATEGORIES, ...habits.map((h) => h.category)].map(T))].map((c) => <option key={c} value={c} />)}</datalist>
          <div class="two">
            <Field label={T('Reminder time')} error={show(errors.reminder)}><input type="time" value={f.reminder} onInput={(e) => set({ reminder: e.currentTarget.value })} /></Field>
            <Field label={T('Starts')} error={show(errors.start)}><input type="date" value={f.start} onInput={(e) => set({ start: e.currentTarget.value })} /></Field>
          </div>
          <p class="hint">{T('Reminders reach you through your calendar app. Get them from Preferences.')}</p>
        </details>

        <div class="actions sticky">
          <button type="button" class="btn" onClick={onClose}>{T('Cancel')}</button>
          <button type="submit" class="btn btn-primary">{habit ? T('Save changes') : T('Add habit')}</button>
        </div>
      </form>
    </Sheet>
  );
}
