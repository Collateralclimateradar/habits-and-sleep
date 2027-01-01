import { ChevronLeft, ChevronRight } from 'lucide-preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { store, useJournal } from '../data/context';
import { addMonths, dayName, fmtDate, longDate, monthEnd, monthStart, range, shortDate, weekday } from '../domain/dates';
import { isActive, joined, planOn, runs, startOf, statusOn, tally, valueOn, type Runs } from '../domain/habits';
import { afterPrep, L, T } from '../domain/lang';
import { plural } from '../domain/time';
import type { Entry, Habit, ISODate } from '../domain/types';
import { Sheet, Stepper } from '../ui/controls';
import { Patch } from '../ui/Patch';

/** How one day went, in words. */
export function dayWord(h: Habit, d: ISODate, entries: ReadonlyMap<string, Entry>, today: ISODate): string {
  const v = valueOn(h, d, entries), t = planOn(h, d)?.target ?? 1;
  return T({ done: 'kept', skipped: 'skipped', partial: L(`${v} of ${t}`, `${v} من ${t}`), open: 'not yet', missed: 'not kept', optional: 'not kept', off: 'not planned' }[statusOn(h, d, entries, today)]);
}

export function AmountSheet({ habit: h, date, onClose }: { habit: Habit; date: ISODate; onClose: () => void }) {
  const { entries } = useJournal();
  const target = planOn(h, date)!.target;
  return (
    <Sheet title={longDate(date)} onClose={onClose}>
      <Stepper label={h.unit || T('Amount')} value={valueOn(h, date, entries)} max={1e6} step={h.step} format={(n) => L(`${n} of ${target} ${h.unit}`, `${n} من ${target} ${h.unit}`)} onChange={(n) => store.setEntry(h.id, date, n)} />
      <div class="actions"><button type="button" class="btn btn-primary" onClick={onClose}>{T('Done')}</button></div>
    </Sheet>
  );
}

function runText(r: Runs): string {
  if (r.current) return L(`${plural(r.current, r.unit)} in a row`, `مستمرة ${afterPrep(plural(r.current, r.unit))}`);
  return r.best ? L(`Longest ${plural(r.best, r.unit)}`, `أطول مدة ${plural(r.best, r.unit)}`) : T('No run yet');
}

/** Habits down the side, the days of a month across, and a line through the days each one carried on. */
export function HabitTable({ habits }: { habits: Habit[] }) {
  const { today, entries, settings } = useJournal();
  const [m, setM] = useState(monthStart(today));
  const [amount, setAmount] = useState<{ h: Habit; d: ISODate } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const days = range(m, monthEnd(m)), now = m === monthStart(today);
  const oldest = monthStart(habits.map(startOf).sort()[0] ?? today);
  const month = fmtDate(m, { month: 'long', year: 'numeric' });

  // Open with today in view, whichever way the page reads.
  useLayoutEffect(() => {
    const el = box.current!, head = el.querySelector('.is-today') ?? el.querySelector('thead th:nth-child(2)'), name = el.querySelector('thead th')!;
    if (!head) return;
    const b = el.getBoundingClientRect(), t = head.getBoundingClientRect(), n = name.getBoundingClientRect().width;
    const mid = b.left + b.width / 2 + (getComputedStyle(el).direction === 'rtl' ? -n / 2 : n / 2);
    el.scrollLeft += t.left + t.width / 2 - mid;
  }, [m, settings.lang]);

  const tap = (h: Habit, d: ISODate) => {
    if (h.measure === 'count' && planOn(h, d)!.target > 1) setAmount({ h, d }); else store.tap(h, d);
  };
  return (
    <section class="chart-block">
      <div class="block-head"><h2>{month}</h2>
        <span><button type="button" class="icon-btn" aria-label={T('Month before')} disabled={m <= oldest} onClick={() => setM(addMonths(m, -1))}><ChevronLeft size={20} /></button>
          <button type="button" class="icon-btn" aria-label={T('Month after')} disabled={now} onClick={() => setM(addMonths(m, 1))}><ChevronRight size={20} /></button></span></div>
      <p class="sub">{T('A line joins the days a habit carried on. Tap a day to change it.')}</p>
      <div class="days-wrap" ref={box} tabIndex={0} role="region" aria-label={month}>
        <table class="days-table">
          <thead><tr><th scope="col">{T('Habit')}</th>
            {days.map((d) => <th scope="col" key={d} class={d === today ? 'is-today' : ''}><span aria-hidden="true">{dayName(weekday(d), 'narrow')}<b>{+d.slice(8)}</b></span><span class="sr">{longDate(d)}</span></th>)}
            <th scope="col">{T('Kept')}</th></tr></thead>
          <tbody>{habits.map((h) => {
            const run = runs(h, entries, today, settings.weekStart, settings.forgiving);
            const join = joined(h, days[0]!, days[days.length - 1]!, entries, today);
            const t = tally(h, days[0]!, days[days.length - 1]!, entries, today, settings.weekStart);
            return (
              <tr key={h.id}>
                <th scope="row"><a href={`#habit-${h.id}`}>{h.name}</a><small>{runText(run)}{run.since && <span>{L(`since ${shortDate(run.since)}`, `منذ ${shortDate(run.since)}`)}</span>}</small></th>
                {days.map((d) => {
                  const s = d > today ? 'off' : statusOn(h, d, entries, today), j = join.get(d);
                  return (
                    <td key={d} class={j ? `join${j.before ? ' before' : ''}${j.after ? ' after' : ''}` : ''}>
                      <button type="button" disabled={d > today || !isActive(h, d)} aria-label={`${h.name}${L(', ', '، ')}${longDate(d)}${L(', ', '، ')}${d > today ? T('not yet') : dayWord(h, d, entries, today)}`} onClick={() => tap(h, d)}>
                        <Patch color={h.color} status={s} size="s" />
                      </button>
                    </td>
                  );
                })}
                <td class="days-kept">{t.expected ? `${t.kept}/${t.expected}` : '–'}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      {amount && <AmountSheet habit={amount.h} date={amount.d} onClose={() => setAmount(null)} />}
    </section>
  );
}
