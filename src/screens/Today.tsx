import { iso, L, T } from '../domain/lang';
import { ChevronLeft, ChevronRight, MoreHorizontal, Plus } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { nowMinutes, store, useJournal } from '../data/context';
import { addDays, dayName, fmtDate, range, weekday, weekStartOf } from '../domain/dates';
import { PARTS } from '../domain/defaults';
import {
  dayTally, isActive, isDue, planOn, quotaWeek, rateOf, startOf, statusOn, valueOn, type DayStatus,
} from '../domain/habits';
import { checkNight, nightsBetween, qualityLabel, sleepStats, usualTimes } from '../domain/sleep';
import { clock, duration, wrap } from '../domain/time';
import type { Habit, ISODate } from '../domain/types';
import { toast } from '../ui/controls';
import { Moon } from '../ui/Moon';
import { NightTrack } from '../ui/NightTrack';
import { Patch } from '../ui/Patch';
import { HabitActions } from './HabitActions';
import { HabitForm } from './HabitForm';
import { QualityPicker, SleepSheet, timesLabel } from './SleepSheet';

export function Today() {
  const j = useJournal();
  const { today, habits, entries, settings } = j;
  const [picked, setPicked] = useState<ISODate | null>(null);
  const date = picked && picked <= today ? picked : today;
  const [sheet, setSheet] = useState<{ kind: 'sleep' } | { kind: 'new' } | { kind: 'habit'; id: string } | null>(null);
  const close = () => setSheet(null);

  const active = habits.filter((h) => isActive(h, date) || statusOn(h, date, entries, today) === 'done');
  const week = weekStartOf(date, settings.weekStart);
  const wants = (h: Habit) => {
    if (isDue(h, date) || valueOn(h, date, entries) > 0) return true;
    if (planOn(h, date)?.schedule.kind !== 'quota') return false;
    const q = quotaWeek(h, week, entries, today);
    return !q || q.done < q.goal;
  };
  const shown = active.filter(wants), rest = active.filter((h) => !wants(h));
  const t = dayTally(habits, date, entries);
  const skipped = shown.every((h) => ['done', 'skipped', 'optional'].includes(statusOn(h, date, entries, today)));
  const allDone = t.expected > 0 && t.kept === t.expected && skipped;
  const open = sheet?.kind === 'habit' ? habits.find((h) => h.id === sheet.id) : undefined;
  const lateNight = date === today && nowMinutes() < 240;

  return (
    <div class="today">
      <header class="day-head">
        <div>
          <h1>{date === today ? dayName(weekday(date)) : relative(date, today)}</h1>
          <p>{fmtDate(date, { day: 'numeric', month: 'long' })}{t.expected > 0 && <>{L(', ', '، ')}{allDone ? T('all kept') : t.kept === 0 && date === today ? L(`${t.expected} planned`, `المخطط ${t.expected}`) : L(`${t.kept} of ${t.expected} kept`, `تم ${t.kept} من ${t.expected}`)}</>}</p>
        </div>
        {date !== today && <button type="button" class="btn" onClick={() => setPicked(null)}>{T('Back to today')}</button>}
      </header>
      <WeekStrip date={date} onPick={setPicked} />
      {lateNight && habits.length > 0 && (
        <p class="late">{L('It’s past midnight. ', 'تجاوز الوقت منتصف الليل. ')}<button type="button" class="link" onClick={() => setPicked(addDays(today, -1))}>{L('Finish ', 'إكمال يوم ')}{dayName(weekday(addDays(today, -1)))}</button></p>
      )}

      <div class="today-cols">
        <section class="today-side" aria-label={T('Sleep')}>
          <LastNight date={date} onOpen={() => setSheet({ kind: 'sleep' })} />
        </section>
        <section class="today-main" aria-label={T('Habits')}>
          {!habits.some((h) => !h.archivedOn) ? (
            <div class="empty">
              <h2>{T('Start with one habit')}</h2>
              <p>{T('Pick something small enough to do on a bad day. You can always ask for more later.')}</p>
              <button type="button" class="btn btn-primary" onClick={() => setSheet({ kind: 'new' })}>{T('Add a habit')}</button>
            </div>
          ) : !shown.length ? (
            <div class="empty"><h2>{T('Nothing planned')}</h2><p>{rest.length ? T('Your habits have the day off, and so do you.') : date < startOfAll(habits) ? T('This was before your first habit began.') : T('All your habits are paused.')}</p></div>
          ) : PARTS.map((p) => {
            const group = shown.filter((h) => h.part === p.id);
            return group.length > 0 && (
              <div class="part" key={p.id}>
                <h2>{T(p.label)}</h2>
                <ul class="rows">{group.map((h) => <Row key={h.id} habit={h} date={date} week={week} onMore={() => setSheet({ kind: 'habit', id: h.id })} />)}</ul>
              </div>
            );
          })}
          {allDone && <p class="done-note">{date === today ? L('That’s everything for today.', 'اكتمل كل شيء اليوم.') : L('That’s everything for this day.', 'اكتمل كل شيء في هذا اليوم.')}</p>}
          {rest.length > 0 && shown.length > 0 && (
            <details class="rest">
              <summary>{date === today ? L('Not needed today', 'غير مطلوبة اليوم') : L('Not needed this day', 'غير مطلوبة في هذا اليوم')} ({rest.length})</summary>
              <ul class="rows">{rest.map((h) => <Row key={h.id} habit={h} date={date} week={week} onMore={() => setSheet({ kind: 'habit', id: h.id })} />)}</ul>
            </details>
          )}
          {habits.some((h) => !h.archivedOn) && (
            <button type="button" class="add-row" onClick={() => setSheet({ kind: 'new' })}><Plus size={18} aria-hidden="true" />{T('Add a habit')}</button>
          )}
        </section>
        {date === today && <div class="asides"><Asides /></div>}
      </div>

      {sheet?.kind === 'sleep' && <SleepSheet date={date} onClose={close} />}
      {sheet?.kind === 'new' && <HabitForm onClose={close} />}
      {open && <HabitActions habit={open} date={date} siblings={shown.filter((h) => h.part === open.part)} onClose={close} />}
    </div>
  );
}

const relative = (d: ISODate, today: ISODate) => (d === addDays(today, -1) ? T('Yesterday') : dayName(weekday(d)));
const startOfAll = (hs: Habit[]) => hs.map(startOf).sort()[0]!;

function WeekStrip({ date, onPick }: { date: ISODate; onPick: (d: ISODate) => void }) {
  const { today, habits, entries, settings } = useJournal();
  const start = weekStartOf(date, settings.weekStart);
  const prev = addDays(start, -1), next = addDays(start, 7);
  return (
    <nav class="week" aria-label={T('Choose a day')}>
      <button type="button" class="icon-btn" aria-label={T('Week before')} onClick={() => onPick(prev)}><ChevronLeft size={20} /></button>
      {range(start, addDays(start, 6)).map((d) => {
        const t = dayTally(habits, d, entries), r = d <= today ? rateOf(t) : null;
        return (
          <button type="button" key={d} disabled={d > today} aria-current={d === date ? 'date' : undefined} onClick={() => onPick(d)}>
            <span>{dayName(weekday(d), 'short')}</span>
            <b class={r === 1 ? 'full' : ''} style={{ '--fill': `${(r ?? 0) * 100}%` }}><i>{+d.slice(8)}</i></b>
            <span class="sr">{fmtDate(d, { month: 'long' })}{r !== null && L(`, ${t.kept} of ${t.expected} kept`, `، تم ${t.kept} من ${t.expected}`)}</span>
          </button>
        );
      })}
      <button type="button" class="icon-btn" aria-label={T('Week after')} disabled={next > today} onClick={() => onPick(next > today ? today : next)}><ChevronRight size={20} /></button>
    </nav>
  );
}

const STATUS_WORD: Partial<Record<DayStatus, string>> = { done: 'done', skipped: 'skipped', partial: 'started', missed: 'not done' };

function Row({ habit: h, date, week, onMore }: { habit: Habit; date: ISODate; week: ISODate; onMore: () => void }) {
  const { entries, today, settings } = useJournal();
  const status = statusOn(h, date, entries, today);
  const plan = planOn(h, date)!;
  const v = valueOn(h, date, entries);
  const counted = h.measure === 'count' && plan.target > 1;
  const q = plan.schedule.kind === 'quota' ? quotaWeek(h, week, entries, today) : null;
  const focus = settings.focus?.habitId === h.id && settings.focus.week === weekStartOf(today, settings.weekStart) && date === today;
  const meta = [
    focus && T('This week’s focus'),
    status === 'skipped' ? T('Skipped') : h.cue && L(`After ${iso(h.cue)}`, `بعد ${iso(h.cue)}`),
    q && L(`${q.done} of ${q.goal} this week`, `${q.done} من ${q.goal} هذا الأسبوع`),
  ].filter(Boolean).join(L(', ', '، '));
  const tap = () => {
    const undo = store.tap(h, date);
    const now = statusOn(h, date, store.state.entries, today);
    if (now === 'done' && status !== 'done') navigator.vibrate?.(12);
    if (status === 'done' && !counted) toast(T('Unmarked'), undo);
  };
  return (
    <li class={`row is-${status}`}>
      <button type="button" class="row-main" aria-pressed={counted ? undefined : status === 'done'} onClick={tap}>
        <Patch color={h.color} icon={h.icon} status={status} fill={v / plan.target} />
        <span class="row-text"><span class="row-name">{h.name}</span>{meta && <span class="row-meta"><span class="sr">, </span>{meta}</span>}</span>
        {counted && <span class="row-count"><b>{v}</b> {L('of', 'من')} {plan.target}<small> {h.unit}</small></span>}
        <span class="sr">{counted ? L(`, add ${h.step}`, `، إضافة ${h.step}`) : STATUS_WORD[status] ? `${L(', ', '، ')}${T(STATUS_WORD[status])}` : ''}</span>
      </button>
      <button type="button" class="icon-btn" aria-label={L(`More for ${h.name}`, `خيارات ${h.name}`)} onClick={onMore}><MoreHorizontal size={20} /></button>
    </li>
  );
}

function LastNight({ date, onOpen }: { date: ISODate; onOpen: () => void }) {
  const { today, sleep, settings } = useJournal();
  const r = sleep.get(date);
  const usual = usualTimes(sleep, date, { bed: settings.usualBed, wake: settings.usualWake });
  const ref = sleepStats(nightsBetween(sleep, addDays(date, -21), addDays(date, -1)));
  const band = ref && ref.nights >= 3 ? { bed: ref.bed, wake: ref.wake } : undefined;
  const title = date === today ? T('Last night') : L(`Night to ${dayName(weekday(date))}`, `الليلة قبل ${dayName(weekday(date))}`);
  if (r) {
    const diff = ref && ref.nights >= 3 ? r.minutes - ref.avgMinutes : 0;
    return (
      <div class="night">
        <div class="night-head"><h2>{title}</h2><button type="button" class="link" onClick={onOpen}>{T('Edit')}</button><Moon date={date} /></div>
        <p class="night-figure">{duration(r.minutes)}</p>
        <p class="night-sub">{timesLabel(r.bed, r.wake, settings.clock)}{r.quality ? `${L(', ', '، ')}${qualityLabel(r.quality).toLowerCase()}` : ''}</p>
        <NightTrack bed={r.bed} wake={r.wake} usual={band} style={settings.clock} />
        {band && <p class="night-foot">{Math.abs(diff) < 10 ? T('About your recent average.') : L(`${duration(diff)} ${diff > 0 ? 'more' : 'less'} than your recent average.`, `${diff > 0 ? 'أكثر' : 'أقل'} من متوسطك الأخير بـ ${duration(diff)}.`)}</p>}
      </div>
    );
  }
  const n = checkNight(date, usual.bed, usual.wake, sleep, { today, minutes: nowMinutes() });
  const quick = !n.error;
  return (
    <div class="night">
      <div class="night-head"><h2>{title}</h2><Moon date={date} /></div>
      {quick ? <>
        <p class="night-figure night-times">{timesLabel(n.bed, n.wake, settings.clock)}</p>
        <p class="night-sub">{L('Your usual times, ', 'أوقاتك المعتادة، ')}{duration(n.minutes)}. <button type="button" class="link" onClick={onOpen}>{T('Change times')}</button></p>
        <QualityPicker value={null} label={T('If that’s right, how was it?')} onChange={(quality) => {
          const undo = store.putSleep({ date, bed: n.bed, wake: n.wake, minutes: n.minutes, quality, note: '' });
          toast(L(`${duration(n.minutes)} recorded`, `تم تسجيل ${duration(n.minutes)}`), undo);
        }} />
      </> : <>
        <p class="night-sub">{T('When did you go to bed, and when did you wake up?')}</p>
        <button type="button" class="btn btn-night" onClick={onOpen}>{T('Record sleep')}</button>
      </>}
    </div>
  );
}

/** One or two timely things, only when there's a reason for them. */
function Asides() {
  const { today, settings, habits, sleep } = useJournal();
  const now = nowMinutes();
  const u = usualTimes(sleep, today, { bed: settings.usualBed, wake: settings.usualWake });
  const lights = wrap(u.wake - settings.sleepGoal);
  const thisWeek = weekStartOf(today, settings.weekStart), last = addDays(thisWeek, -7);
  const hadLast = habits.some((h) => startOf(h) < thisWeek) || nightsBetween(sleep, last, addDays(thisWeek, -1)).length > 0;
  return <>
    {now >= 17 * 60 && (
      <p class="aside"><strong>{T('Tonight')}</strong>{L(`Lights out by ${clock(lights, settings.clock)} gives you ${duration(settings.sleepGoal)} before your usual ${clock(u.wake, settings.clock)}.`, `النوم قبل ${clock(lights, settings.clock)} يتيح ${duration(settings.sleepGoal)} حتى الاستيقاظ المعتاد ${clock(u.wake, settings.clock)}.`)}</p>
    )}
    {hadLast && settings.reviewSeen !== last && (
      <p class="aside"><strong>{T('Last week’s review is ready')}</strong><a href="#review-last">{T('Read it')}</a></p>
    )}
  </>;
}
